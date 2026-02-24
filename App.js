import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, Dimensions, Alert, Switch, SafeAreaView } from 'react-native';
import { GestureHandlerRootView, FlingGestureHandler, Directions, State } from 'react-native-gesture-handler';
import { Audio } from 'expo-av';

const WINDOW_WIDTH = Dimensions.get('window').width;
const LEVELS = [
  { id: 1, size: 6, title: 'NOVICE' },
  { id: 2, size: 8, title: 'AMATEUR' },
  { id: 3, size: 10, title: 'EXPERT' },
  { id: 4, size: 12, title: 'MASTER' },
  { id: 5, size: 15, title: 'LEGEND' },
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
  const cellSize = (WINDOW_WIDTH - 50) / currentLevel.size;

  // Load level and timer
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

  const movePlayer = (dx, dy) => {
    let curX = playerPos.x;
    let curY = playerPos.y;
    let newTrail = [...trail];
    let moved = false;

    while (true) {
      const cell = grid[curY][curX];
      if ((dy === -1 && cell.walls[0]) || (dx === 1 && cell.walls[1]) || 
          (dy === 1 && cell.walls[2]) || (dx === -1 && cell.walls[3])) break;

      curX += dx;
      curY += dy;
      moved = true;
      newTrail.push(`${curX},${curY}`);
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) break;
    }

    if (moved) {
      setMoves(m => m + 1);
      setPlayerPos({ x: curX, y: curY });
      setTrail([...new Set(newTrail)]);
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) {
        handleWin();
      }
    }
  };

  const handleWin = () => {
    setIsActive(false);
    const isNewBest = !bestTimes[levelIdx] || seconds < bestTimes[levelIdx];
    if (isNewBest) setBestTimes(prev => ({...prev, [levelIdx]: seconds}));
    Alert.alert("VICTORY", `Time: ${seconds}s | Moves: ${moves + 1}`, [
      { text: "Next Level", onPress: () => setLevelIdx((levelIdx + 1) % LEVELS.length) }
    ]);
  };

  const NavBtn = ({ icon, onPress, style }) => (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={[styles.navBtn, style]}>
      <Text style={styles.navBtnText}>{icon}</Text>
    </TouchableOpacity>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView style={styles.container}>
        <View style={styles.topSection}>
          <Text style={styles.levelTitle}>{currentLevel.title}</Text>
          <View style={styles.statRow}>
            <View style={styles.statCard}><Text style={styles.statLabel}>TIME</Text><Text style={styles.statValue}>{seconds}s</Text></View>
            <View style={styles.statCard}><Text style={styles.statLabel}>STEPS</Text><Text style={styles.statValue}>{moves}</Text></View>
            <View style={styles.statCard}><Text style={styles.statLabel}>BEST</Text><Text style={styles.statValue}>{bestTimes[levelIdx] || '--'}s</Text></View>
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
          <View style={styles.toggleContainer}>
            <Text style={styles.toggleText}>SWIPE</Text>
            <Switch value={isGestureEnabled} onValueChange={setIsGestureEnabled} trackColor={{ false: "#333", true: "#FFD700" }} thumbColor="#FFF" />
          </View>

          {!isGestureEnabled && (
            <View style={styles.dpad}>
              <NavBtn icon="▲" onPress={() => movePlayer(0, -1)} />
              <View style={styles.row}>
                <NavBtn icon="◀" onPress={() => movePlayer(-1, 0)} />
                <NavBtn icon="↻" onPress={initLevel} style={styles.resetBtn} />
                <NavBtn icon="▶" onPress={() => movePlayer(1, 0)} />
              </View>
              <NavBtn icon="▼" onPress={() => movePlayer(0, 1)} />
            </View>
          )}
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F0F1E', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20 },
  topSection: { width: '100%', alignItems: 'center', paddingTop: 20 },
  levelTitle: { fontSize: 28, fontWeight: '900', color: '#FFF', letterSpacing: 2, marginBottom: 15 },
  statRow: { flexDirection: 'row', gap: 15 },
  statCard: { backgroundColor: '#1A1A2E', padding: 10, borderRadius: 12, minWidth: 80, alignItems: 'center', borderWidth: 1, borderColor: '#333' },
  statLabel: { color: '#888', fontSize: 10, fontWeight: 'bold' },
  statValue: { color: '#FFD700', fontSize: 18, fontWeight: '900' },
  maze: { backgroundColor: '#1A1A2E', borderRadius: 8, borderWidth: 4, borderColor: '#333', overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { borderColor: '#2E2E4E', justifyContent: 'center', alignItems: 'center' },
  player: { backgroundColor: '#FFD700', shadowColor: '#FFD700', shadowRadius: 10, shadowOpacity: 0.8, elevation: 10 },
  trailDot: { backgroundColor: 'rgba(255, 215, 0, 0.2)', borderRadius: 50 },
  footer: { width: '100%', alignItems: 'center', paddingBottom: 20 },
  toggleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20, backgroundColor: '#1A1A2E', paddingHorizontal: 15, paddingVertical: 5, borderRadius: 20 },
  toggleText: { color: '#FFF', fontSize: 12, fontWeight: 'bold', marginRight: 10 },
  dpad: { alignItems: 'center' },
  navBtn: { backgroundColor: '#1A1A2E', width: 60, height: 60, borderRadius: 15, justifyContent: 'center', alignItems: 'center', margin: 4, borderWidth: 1, borderColor: '#333', elevation: 5 },
  resetBtn: { backgroundColor: '#FF4757', borderColor: '#FF4757' },
  navBtnText: { color: '#FFF', fontSize: 24 }
});
