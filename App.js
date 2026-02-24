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
  
  const currentLevel = LEVELS[levelIdx];
  const cellSize = (WINDOW_WIDTH - 40) / currentLevel.size;

  useEffect(() => {
    initLevel();
  }, [levelIdx]);

  const initLevel = () => {
    const size = currentLevel.size;
    let newGrid = [];
    
    // Initialize cells
    for (let y = 0; y < size; y++) {
      let row = [];
      for (let x = 0; x < size; x++) {
        row.push({ x, y, visited: false, walls: [true, true, true, true] }); // Top, Right, Bottom, Left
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
        // Remove walls between current and next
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
  };

  const movePlayer = (dx, dy) => {
    const { x, y } = playerPos;
    const cell = grid[y][x];
    
    // Check if wall exists in movement direction
    if (dy === -1 && cell.walls[0]) return; // Up
    if (dx === 1 && cell.walls[1]) return;  // Right
    if (dy === 1 && cell.walls[2]) return;  // Down
    if (dx === -1 && cell.walls[3]) return; // Left

    const newX = x + dx;
    const newY = y + dy;

    setPlayerPos({ x: newX, y: newY });

    // Win condition: bottom-right corner
    if (newX === currentLevel.size - 1 && newY === currentLevel.size - 1) {
      if (levelIdx < LEVELS.length - 1) {
        Alert.alert("Level Complete!", "Next level unlocked.", [{ text: "Next", onPress: () => setLevelIdx(levelIdx + 1) }]);
      } else {
        Alert.alert("Congratulations!", "You beat all levels!");
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.levelText}>{currentLevel.title}</Text>
        <TouchableOpacity onPress={initLevel} style={styles.resetBtn}><Text style={{color: 'white'}}>🔄</Text></TouchableOpacity>
      </View>

      <View style={[styles.maze, { width: WINDOW_WIDTH - 40, height: WINDOW_WIDTH - 40 }]}>
        {grid.map((row, y) => (
          <View key={y} style={styles.row}>
            {row.map((cell, x) => (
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
                {playerPos.x === x && playerPos.y === y && <View style={[styles.player, { width: cellSize * 0.6, height: cellSize * 0.6, borderRadius: cellSize }]} />}
                {x === currentLevel.size - 1 && y === currentLevel.size - 1 && <Text style={{fontSize: cellSize * 0.5}}>🚩</Text>}
              </View>
            ))}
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
  container: { flex: 1, backgroundColor: '#E6E6FA', alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  levelText: { fontSize: 22, fontWeight: '900', color: '#FFB6C1', marginRight: 20 },
  maze: { backgroundColor: '#2D2D5A', borderColor: '#CCC', borderWidth: 4, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cell: { borderColor: '#8888AA', justifyContent: 'center', alignItems: 'center' },
  player: { 
    backgroundColor: '#FFD700', 
    shadowColor: "#FFD700",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 10 
  },
  controls: { marginTop: 40 },
  btn: { backgroundColor: '#FFF', padding: 15, margin: 5, borderRadius: 12, width: 80, alignItems: 'center', elevation: 3 },
  btnText: { fontWeight: 'bold', color: '#2D2D5A' },
  resetBtn: { padding: 10, backgroundColor: '#FFB6C1', borderRadius: 50 }
});
