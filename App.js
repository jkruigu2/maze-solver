import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, Dimensions, Alert, Switch } from 'react-native';
import { GestureHandlerRootView, FlingGestureHandler, Directions, State } from 'react-native-gesture-handler';

const WINDOW_WIDTH = Dimensions.get('window').width;
const LEVELS = [
  { id: 1, size: 6, title: 'CLASSIC-1' },
  { id: 2, size: 8, title: 'CLASSIC-2' },
  { id: 3, size: 10, title: 'CLASSIC-3' },
  { id: 4, size: 12, title: 'CLASSIC-4' },
];

export default function App() {
  const [levelIdx, setLevelIdx] = useState(0);
  const [grid, setGrid] = useState([]);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });
  const [trail, setTrail] = useState([]);
  const [isGestureEnabled, setIsGestureEnabled] = useState(false);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [bestTimes, setBestTimes] = useState({});
  const timerRef = useRef(null);

  const currentLevel = LEVELS[levelIdx];
  const cellSize = (WINDOW_WIDTH - 40) / currentLevel.size;

  useEffect(() => { initLevel(); }, [levelIdx]);

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isActive]);

  const initLevel = () => {
    setIsActive(false); setSeconds(0); setMoves(0);
    const size = currentLevel.size;
    let newGrid = Array.from({ length: size }, (_, y) => 
      Array.from({ length: size }, (_, x) => ({ x, y, visited: false, walls: [true, true, true, true] }))
    );

    const stack = [];
    let current = newGrid[0][0];
    current.visited = true;
    const getNeighbors = (c) => {
      const neighbors = [];
      if (c.y > 0 && !newGrid[c.y - 1][c.x].visited) neighbors.push({ cell: newGrid[c.y - 1][c.x], dir: 0 });
      if (c.x < size - 1 && !newGrid[c.y][c.x + 1].visited) neighbors.push({ cell: newGrid[c.y][c.x + 1], dir: 1 });
      if (c.y < size - 1 && !newGrid[c.y + 1][c.x].visited) neighbors.push({ cell: newGrid[c.y + 1][c.x], dir: 2 });
      if (c.x > 0 && !newGrid[c.y][c.x - 1].visited) neighbors.push({ cell: newGrid[c.y][c.x - 1], dir: 3 });
      return neighbors;
    };

    while (true) {
      const neighbors = getNeighbors(current);
      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        current.walls[next.dir] = false;
        next.cell.walls[(next.dir + 2) % 4] = false;
        stack.push(current); current = next.cell; current.visited = true;
      } else if (stack.length > 0) current = stack.pop();
      else break;
    }
    setGrid(newGrid); setPlayerPos({ x: 0, y: 0 }); setTrail(["0,0"]); setIsActive(true);
  };

  // AUTOMATIC SLIDE LOGIC
  const movePlayer = (dx, dy) => {
    let curX = playerPos.x;
    let curY = playerPos.y;
    let newTrail = [...trail];
    let moved = false;

    while (true) {
      const cell = grid[curY][curX];
      // Check wall in direction
      if (dy === -1 && cell.walls[0]) break;
      if (dx === 1 && cell.walls[1]) break;
      if (dy === 1 && cell.walls[2]) break;
      if (dx === -1 && cell.walls[3]) break;

      curX += dx;
      curY += dy;
      moved = true;
      newTrail.push(`${curX},${curY}`);

      // Stop if reached goal mid-slide
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) break;
    }

    if (moved) {
      setMoves(m => m + 1);
      setPlayerPos({ x: curX, y: curY });
      setTrail([...new Set(newTrail)]);

      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) {
        setIsActive(false);
        const isNewBest = !bestTimes[levelIdx] || seconds < bestTimes[levelIdx];
        if (isNewBest) setBestTimes(prev => ({...prev, [levelIdx]: seconds}));
        Alert.alert("Goal!", `Time: ${seconds}s`, [{ text: "Next", onPress: () => setLevelIdx((levelIdx + 1) % LEVELS.length) }]);
      }
    }
  };

  const NavBtn = ({ icon, onPress, style }) => (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={[styles.navBtn, style]}>
      <Text style={styles.navBtnText}>{icon}</Text>
    </TouchableOpacity>
  );

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.topStats}>
        <View style={styles.statLine} />
        <Text style={styles.levelTitle}>{currentLevel.title}</Text>
        <View style={styles.statRow}>
          <Text style={styles.statItem}>⏱ {seconds}s</Text>
          <Text style={styles.statItem}>Steps: {moves}</Text>
          <Text style={styles.statItem}>🏆 {bestTimes[levelIdx] || '--'}s</Text>
        </View>
      </View>

      <FlingGestureHandler direction={Directions.UP} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(0, -1)}>
        <FlingGestureHandler direction={Directions.DOWN} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(0, 1)}>
          <FlingGestureHandler direction={Directions.LEFT} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(-1, 0)}>
            <FlingGestureHandler direction={Directions.RIGHT} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(1, 0)}>
              <View style={[styles.maze, { width: WINDOW_WIDTH - 40, height: WINDOW_WIDTH - 40 }]}>
                {grid.map((row, y) => (
                  <View key={y} style={styles.row}>
                    {row.map((cell, x) => (
                      <View key={x} style={[styles.cell, { 
                        width: cellSize, height: cellSize,
                        borderTopWidth: cell.walls[0] ? 2 : 0, borderRightWidth: cell.walls[1] ? 2 : 0,
                        borderBottomWidth: cell.walls[2] ? 2 : 0, borderLeftWidth: cell.walls[3] ? 2 : 0,
                      }]}>
                        {trail.includes(`${x},${y}`) && !(playerPos.x === x && playerPos.y === y) && (
                          <View style={[styles.trailDot, { width: cellSize * 0.25, height: cellSize * 0.25 }]} />
                        )}
                        {playerPos.x === x && playerPos.y === y && <View style={[styles.player, { width: cellSize * 0.6, height: cellSize * 0.6, borderRadius: cellSize }]} />}
                        {x === currentLevel.size - 1 && y === currentLevel.size - 1 && <Text style={{fontSize: cellSize * 0.6}}>🚩</Text>}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </FlingGestureHandler>
          </FlingGestureHandler>
        </FlingGestureHandler>
      </FlingGestureHandler>

      <View style={styles.footer}>
        <View style={styles.modeToggle}>
          <Text style={styles.modeText}>{isGestureEnabled ? "SWIPE MODE" : "BUTTON MODE"}</Text>
          <Switch value={isGestureEnabled} onValueChange={setIsGestureEnabled} thumbColor="#FFF" trackColor={{ false: "#CCC", true: "#FF6B6B" }} />
        </View>

        {!isGestureEnabled && (
          <View style={styles.dpad}>
            <NavBtn icon="▲" onPress={() => movePlayer(0, -1)} />
            <View style={styles.row}>
              <NavBtn icon="◀" onPress={() => movePlayer(-1, 0)} />
              <NavBtn icon="●" onPress={initLevel} style={styles.resetInnerBtn} />
              <NavBtn icon="▶" onPress={() => movePlayer(1, 0)} />
            </View>
            <NavBtn icon="▼" onPress={() => movePlayer(0, 1)} />
          </View>
        )}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FE', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 50 },
  topStats: { alignItems: 'center', width: '100%' },
  levelTitle: { fontSize: 32, fontWeight: '900', color: '#1A1A2E', marginBottom: 5 },
  statRow: { flexDirection: 'row', gap: 20 },
  statItem: { fontSize: 14, fontWeight: '600', color: '#666' },
  maze: { backgroundColor: '#1A1A2E', borderRadius: 12, borderWidth: 4, borderColor: '#1A1A2E', elevation: 20, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 15 },
  row: { flexDirection: 'row' },
  cell: { borderColor: '#3E3E5E', justifyContent: 'center', alignItems: 'center' },
  player: { backgroundColor: '#FFD700', elevation: 10, shadowColor: '#FFD700', shadowRadius: 10, shadowOpacity: 0.8 },
  trailDot: { backgroundColor: 'rgba(255, 215, 0, 0.3)', borderRadius: 50 },
  footer: { width: '100%', alignItems: 'center' },
  modeToggle: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, backgroundColor: '#FFF', padding: 8, borderRadius: 30, elevation: 2 },
  modeText: { fontSize: 10, fontWeight: '800', marginHorizontal: 10, color: '#333' },
  dpad: { alignItems: 'center' },
  navBtn: { backgroundColor: '#1A1A2E', width: 65, height: 65, borderRadius: 20, justifyContent: 'center', alignItems: 'center', margin: 5, elevation: 8, shadowColor: '#000', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.2 },
  resetInnerBtn: { backgroundColor: '#FF6B6B' },
  navBtnText: { color: '#FFF', fontSize: 24, fontWeight: 'bold' }
});
