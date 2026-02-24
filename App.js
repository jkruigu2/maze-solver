import React, { useState, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, Dimensions, Alert } from 'react-native';

const WINDOW_WIDTH = Dimensions.get('window').width;
const LEVELS = [
  { id: 1, size: 6, title: 'CLASSIC-1' },
  { id: 2, size: 8, title: 'CLASSIC-2' },
  { id: 3, size: 10, title: 'CLASSIC-3' },
  { id: 4, size: 12, title: 'CLASSIC-4' },
  { id: 5, size: 14, title: 'CLASSIC-5' },
];

export default function App() {
  const [levelIdx, setLevelIdx] = useState(0);
  const [grid, setGrid] = useState([]);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });
  const [trail, setTrail] = useState([]); // NEW: Tracks visited coordinates

  const currentLevel = LEVELS[levelIdx];
  const cellSize = (WINDOW_WIDTH - 40) / currentLevel.size;

  useEffect(() => {
    initLevel();
  }, [levelIdx]);

  const initLevel = () => {
    const size = currentLevel.size;
    let newGrid = [];
    for (let y = 0; y < size; y++) {
      let row = [];
      for (let x = 0; x < size; x++) {
        row.push({ x, y, visited: false, walls: [true, true, true, true] });
      }
      newGrid.push(row);
    }

    // DFS Maze Generation
    const stack = [];
    let current = newGrid[0][0];
    current.visited = true;
    const getNeighbors = (cell) => {
      const neighbors = [];
      const { x, y } = cell;
      if (y > 0 && !newGrid[y - 1][x].visited) neighbors.push({ cell: newGrid[y - 1][x], dir: 0 });
      if (x < size - 1 && !newGrid[y][x + 1].visited) neighbors.push({ cell: newGrid[y][x + 1], dir: 1 });
      if (y < size - 1 && !newGrid[y + 1][x].visited) neighbors.push({ cell: newGrid[y + 1][x], dir: 2 });
      if (x > 0 && !newGrid[y][x - 1].visited) neighbors.push({ cell: newGrid[y][x - 1], dir: 3 });
      return neighbors;
    };

    let finished = false;
    while (!finished) {
      const neighbors = getNeighbors(current);
      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        current.walls[next.dir] = false;
        next.cell.walls[(next.dir + 2) % 4] = false;
        stack.push(current);
        current = next.cell;
        current.visited = true;
      } else if (stack.length > 0) {
        current = stack.pop();
      } else {
        finished = true;
      }
    }

    setGrid(newGrid);
    setPlayerPos({ x: 0, y: 0 });
    setTrail(["0,0"]); // Reset trail with starting position
  };

  const movePlayer = (dx, dy) => {
    const { x, y } = playerPos;
    const cell = grid[y][x];
    
    if (dy === -1 && cell.walls[0]) return;
    if (dx === 1 && cell.walls[1]) return;
    if (dy === 1 && cell.walls[2]) return;
    if (dx === -1 && cell.walls[3]) return;

    const newX = x + dx;
    const newY = y + dy;
    const coordKey = `${newX},${newY}`;

    setPlayerPos({ x: newX, y: newY });
    
    // NEW: Add to trail if not already there
    setTrail(prev => prev.includes(coordKey) ? prev : [...prev, coordKey]);

    if (newX === currentLevel.size - 1 && newY === currentLevel.size - 1) {
      setTimeout(() => {
        if (levelIdx < LEVELS.length - 1) {
          Alert.alert("Level Complete!", "Moving to next level...", [{ text: "Next", onPress: () => setLevelIdx(levelIdx + 1) }]);
        } else {
          Alert.alert("Victory!", "You've finished all levels.");
        }
      }, 100);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.levelText}>{currentLevel.title}</Text>
        <TouchableOpacity onPress={initLevel} style={styles.resetBtn}><Text>🔄</Text></TouchableOpacity>
      </View>

      <View style={[styles.maze, { width: WINDOW_WIDTH - 40, height: WINDOW_WIDTH - 40 }]}>
        {grid.map((row, y) => (
          <View key={y} style={styles.row}>
            {row.map((cell, x) => {
              const isPlayer = playerPos.x === x && playerPos.y === y;
              const isGoal = x === currentLevel.size - 1 && y === currentLevel.size - 1;
              const isTrail = trail.includes(`${x},${y}`);

              return (
                <View key={x} style={[
                  styles.cell,
                  { 
                    width: cellSize, height: cellSize,
                    borderTopWidth: cell.walls[0] ? 2 : 0,
                    borderRightWidth: cell.walls[1] ? 2 : 0,
                    borderBottomWidth: cell.walls[2] ? 2 : 0,
                    borderLeftWidth: cell.walls[3] ? 2 : 0,
                  }
                ]}>
                  {/* TRAIL RENDERING */}
                  {isTrail && !isPlayer && !isGoal && (
                    <View style={[styles.trailDot, { width: cellSize * 0.2, height: cellSize * 0.2 }]} />
                  )}
                  
                  {isPlayer && <View style={[styles.player, { width: cellSize * 0.6, height: cellSize * 0.6, borderRadius: cellSize }]} />}
                  {isGoal && <Text style={{fontSize: cellSize * 0.5}}>🚩</Text>}
                </View>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.controls}>
        <TouchableOpacity onPress={() => movePlayer(0, -1)} style={styles.btn}><Text style={styles.btnText}>UP</Text></TouchableOpacity>
        <View style={styles.row}>
          <TouchableOpacity onPress={() => movePlayer(-1, 0)} style={styles.btn}><Text style={styles.btnText}>LEFT</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => movePlayer(1, 0)} style={styles.btn}><Text style={styles.btnText}>RIGHT</Text></TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => movePlayer(0, 1)} style={styles.btn}><Text style={styles.btnText}>DOWN</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#EBE6FF', alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', width: WINDOW_WIDTH - 40, justifyContent: 'space-between', marginBottom: 20 },
  levelText: { fontSize: 24, fontWeight: '900', color: '#FF99BB' },
  maze: { backgroundColor: '#343464', borderColor: '#FFFFFF', borderWidth: 2, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { borderColor: '#A0A0C0', justifyContent: 'center', alignItems: 'center' },
  player: { 
    backgroundColor: '#FFD700', 
    shadowColor: "#FFD700",
    shadowRadius: 8,
    shadowOpacity: 0.8,
    elevation: 8 
  },
  trailDot: {
    backgroundColor: 'rgba(255, 215, 0, 0.3)', // Faint gold trail
    borderRadius: 50,
  },
  controls: { marginTop: 40 },
  btn: { backgroundColor: '#FFF', padding: 18, margin: 5, borderRadius: 15, width: 85, alignItems: 'center', elevation: 2 },
  btnText: { fontWeight: 'bold', color: '#343464' },
  resetBtn: { width: 45, height: 45, backgroundColor: '#FF99BB', borderRadius: 25, justifyContent: 'center', alignItems: 'center' }
});
