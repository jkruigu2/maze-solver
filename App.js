import React, { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity, Text, Alert, Switch, SafeAreaView, StatusBar, Modal, Animated } from 'react-native';
import { GestureHandlerRootView, FlingGestureHandler, Directions, State } from 'react-native-gesture-handler';
import { Audio } from 'expo-av';
import { styles, WINDOW_WIDTH } from './Styles'; 

const LEVELS = [
  { id: 1, size: 5, title: 'TODDLER', speed: 600 },
  { id: 2, size: 6, title: 'NOVICE', speed: 550 },
  { id: 3, size: 6, title: 'EXPLORER', speed: 500 },
  { id: 4, size: 7, title: 'SCOUT', speed: 500 },
  { id: 5, size: 7, title: 'APPRENTICE', speed: 450 }, // First Guard
  { id: 6, size: 8, title: 'AMATEUR', speed: 450 },
  { id: 7, size: 8, title: 'HIKER', speed: 400 },
  { id: 8, size: 9, title: 'NAVIGATOR', speed: 400 },
  { id: 9, size: 9, title: 'PATHFINDER', speed: 350 },
  { id: 10, size: 10, title: 'EXPERT', speed: 350 }, // Multi Guards
  { id: 11, size: 10, title: 'STRATEGIST', speed: 300 },
  { id: 12, size: 11, title: 'RANGER', speed: 300 },
  { id: 13, size: 12, title: 'CHAMPION', speed: 250 },
  { id: 14, size: 13, title: 'MASTER', speed: 250 },
  { id: 15, size: 14, title: 'VANGUARD', speed: 200 },
  { id: 16, size: 15, title: 'WARRIOR', speed: 200 },
  { id: 17, size: 16, title: 'ORACLE', speed: 180 },
  { id: 18, size: 18, title: 'LEGEND', speed: 180 },
  { id: 19, size: 20, title: 'MYTHIC', speed: 150 },
  { id: 20, size: 22, title: 'MAZE GOD', speed: 120 },
];

export default function App() {
  const [levelIdx, setLevelIdx] = useState(0);
  const [grid, setGrid] = useState([]);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });
  const [keyPos, setKeyPos] = useState({ x: -1, y: -1 });
  const [hasKey, setHasKey] = useState(false);
  const [trail, setTrail] = useState([]);
  const [isGestureEnabled, setIsGestureEnabled] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [isDevMenuVisible, setIsDevMenuVisible] = useState(false);
  
  const [enemies, setEnemies] = useState([]);
  const chipAnim = useRef(new Animated.Value(0)).current;
  const [showChip, setShowChip] = useState(false);

  const timerRef = useRef(null);
  const slideSound = useRef(null);
  const thudSound = useRef(null);
  const victorySound = useRef(null);

  const currentLevel = LEVELS[levelIdx];
  const cellSize = (WINDOW_WIDTH - 60) / currentLevel.size;

  const getThemeColor = () => {
    if (levelIdx < 5) return '#00D2D3'; 
    if (levelIdx < 10) return '#1DD1A1'; 
    if (levelIdx < 15) return '#FF9F43'; 
    return '#FF4757'; 
  };

  useEffect(() => {
    async function loadAudio() {
      try {
        const { sound: s1 } = await Audio.Sound.createAsync(require('./assets/slide.wav'));
        const { sound: s2 } = await Audio.Sound.createAsync(require('./assets/thud.wav'));
        const { sound: s3 } = await Audio.Sound.createAsync(require('./assets/victory.wav'));
        slideSound.current = s1; thudSound.current = s2; victorySound.current = s3;
      } catch (e) { console.log("Audio assets missing."); }
    }
    loadAudio();
  }, []);

  useEffect(() => { initLevel(); }, [levelIdx]);

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => setSeconds(s => s + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isActive]);

  // Guard Patrolling Logic
  useEffect(() => {
    if (!isActive || grid.length === 0) return;

    const hazardInterval = setInterval(() => {
      setEnemies(prevEnemies => prevEnemies.map(enemy => {
        let nextX = enemy.x + enemy.dx;
        let nextY = enemy.y + enemy.dy;
        
        const currentCell = grid[enemy.y]?.[enemy.x];
        if (!currentCell) return enemy;

        const hitWall = 
          (enemy.dy === -1 && currentCell.walls[0]) || 
          (enemy.dx === 1 && currentCell.walls[1]) ||
          (enemy.dy === 1 && currentCell.walls[2]) || 
          (enemy.dx === -1 && currentCell.walls[3]);

        if (hitWall || nextX < 0 || nextX >= currentLevel.size || nextY < 0 || nextY >= currentLevel.size) {
          return { ...enemy, dx: -enemy.dx, dy: -enemy.dy };
        }
        return { ...enemy, x: nextX, y: nextY };
      }));
    }, currentLevel.speed);

    return () => clearInterval(hazardInterval);
  }, [isActive, grid, currentLevel.speed]);

  // Collision Detection
  useEffect(() => {
    const hitEnemy = enemies.find(e => e.x === playerPos.x && e.y === playerPos.y);
    if (hitEnemy) {
      playSfx(thudSound);
      setIsActive(false);
      Alert.alert("CAUGHT! 👺", "The guards caught you sliding!", [
        { text: "TRY AGAIN", onPress: () => { setPlayerPos({ x: 0, y: 0 }); setTrail(["0,0"]); setIsActive(true); } }
      ]);
    }
  }, [playerPos, enemies]);

  const triggerChip = () => {
    setShowChip(true);
    Animated.sequence([
      Animated.timing(chipAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(1000),
      Animated.timing(chipAnim, { toValue: 0, duration: 400, useNativeDriver: true })
    ]).start(() => setShowChip(false));
  };

  const initLevel = () => {
    setIsActive(false); 
    setSeconds(0); 
    setHasKey(false);
    const size = currentLevel.size;
    
    // Maze Generation (Recursive Backtracker)
    let newGrid = Array.from({ length: size }, (_, y) => 
      Array.from({ length: size }, (_, x) => ({ x, y, visited: false, walls: [true, true, true, true] }))
    );

    const stack = [];
    let current = newGrid[0][0];
    current.visited = true;

    while (true) {
      const neighbors = [];
      if (current.y > 0 && !newGrid[current.y - 1][current.x].visited) neighbors.push({ cell: newGrid[current.y - 1][current.x], dir: 0 });
      if (current.x < size - 1 && !newGrid[current.y][current.x + 1].visited) neighbors.push({ cell: newGrid[current.y][current.x + 1], dir: 1 });
      if (current.y < size - 1 && !newGrid[current.y + 1][current.x].visited) neighbors.push({ cell: newGrid[current.y + 1][current.x], dir: 2 });
      if (current.x > 0 && !newGrid[current.y][current.x - 1].visited) neighbors.push({ cell: newGrid[current.y][current.x - 1], dir: 3 });

      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        current.walls[next.dir] = false;
        next.cell.walls[(next.dir + 2) % 4] = false;
        stack.push(current); 
        current = next.cell; 
        current.visited = true;
      } else if (stack.length > 0) {
        current = stack.pop();
      } else break;
    }

    // Key Placement (Opposite corner)
    if (levelIdx >= 4) setKeyPos({ x: 0, y: size - 1 });
    else { setKeyPos({ x: -1, y: -1 }); setHasKey(true); }

    // Guard Spawning (Strategic positions)
    const newEnemies = [];
    if (levelIdx >= 4) newEnemies.push({ x: size - 1, y: 1, dx: 0, dy: 1 }); // Level 5+ Vertical
    if (levelIdx >= 9) newEnemies.push({ x: 1, y: size - 1, dx: 1, dy: 0 }); // Level 10+ Horizontal
    if (levelIdx >= 14) newEnemies.push({ x: Math.floor(size/2), y: Math.floor(size/2), dx: 0, dy: 1 }); // Level 15+ Central

    setEnemies(newEnemies);
    setGrid(newGrid); 
    setPlayerPos({ x: 0, y: 0 }); 
    setTrail(["0,0"]); 
    setIsActive(true); 
    triggerChip();
  };

  const playSfx = async (soundRef) => {
    try { if (soundRef.current) await soundRef.current.replayAsync(); } catch (e) {}
  };

  const movePlayer = (dx, dy) => {
    if (!isActive) return;
    let curX = playerPos.x;
    let curY = playerPos.y;
    let newTrail = [...trail];
    let moved = false;

    while (true) {
      const cell = grid[curY][curX];
      // Wall Check
      if ((dy === -1 && cell.walls[0]) || (dx === 1 && cell.walls[1]) || 
          (dy === 1 && cell.walls[2]) || (dx === -1 && cell.walls[3])) break;

      // Intersection Check (Slide logic)
      if (moved && ((dy !== 0 && (!cell.walls[3] || !cell.walls[1])) || (dx !== 0 && (!cell.walls[0] || !cell.walls[2])))) break;

      curX += dx; curY += dy;
      moved = true;
      newTrail.push(`${curX},${curY}`);
      
      if (curX === keyPos.x && curY === keyPos.y && !hasKey) setHasKey(true);
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) break;
    }

    if (moved) {
      playSfx(slideSound);
      setPlayerPos({ x: curX, y: curY });
      setTrail([...new Set(newTrail)]);
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1 && hasKey) {
        setIsActive(false);
        playSfx(victorySound);
        Alert.alert("VICTORY! 🌟", `${currentLevel.title} Cleared in ${seconds}s!`, [
          { text: "NEXT LEVEL", onPress: () => setLevelIdx(Math.min(levelIdx + 1, LEVELS.length - 1)) }
        ]);
      }
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        {showChip && (
          <Animated.View style={[styles.chip, { transform: [{ translateY: chipAnim.interpolate({ inputRange: [0, 1], outputRange: [-50, 20] }) }], opacity: chipAnim }]}>
            <Text style={styles.chipText}>🚀 {currentLevel.title} START!</Text>
          </Animated.View>
        )}

        <View style={styles.container}>
          <View style={styles.topSection}>
            <TouchableOpacity onLongPress={() => setIsDevMenuVisible(true)} delayLongPress={3000}>
              <Text style={[styles.levelTitle, { color: getThemeColor() }]}>{currentLevel.title}</Text>
            </TouchableOpacity>
            <View style={styles.statRow}>
              <View style={styles.statCard}><Text style={styles.statLabel}>TIME</Text><Text style={styles.statValue}>{seconds}s</Text></View>
              <View style={styles.statCard}><Text style={styles.statLabel}>GOAL</Text><Text style={styles.statValue}>{hasKey ? '🚩' : '🔑'}</Text></View>
            </View>
          </View>

          <FlingGestureHandler direction={Directions.UP} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(0, -1)}>
            <FlingGestureHandler direction={Directions.DOWN} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(0, 1)}>
              <FlingGestureHandler direction={Directions.LEFT} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(-1, 0)}>
                <FlingGestureHandler direction={Directions.RIGHT} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(1, 0)}>
                  <View style={[styles.maze, { borderColor: getThemeColor() }]}>
                    {grid.map((row, y) => (
                      <View key={y} style={styles.row}>
                        {row.map((cell, x) => {
                          const dist = Math.sqrt(Math.pow(playerPos.x - x, 2) + Math.pow(playerPos.y - y, 2));
                          // Fog of War: Levels 10+ only see nearby or visited cells
                          const isVisible = levelIdx < 9 || dist < 3.2 || trail.includes(`${x},${y}`);
                          const isEnemy = enemies.find(e => e.x === x && e.y === y);
                          
                          return (
                            <View key={x} style={[styles.cell, { 
                                width: cellSize, height: cellSize, 
                                backgroundColor: isVisible ? '#FFF' : '#2D3436', 
                                borderTopWidth: cell.walls[0] ? 1 : 0, 
                                borderRightWidth: cell.walls[1] ? 1 : 0, 
                                borderBottomWidth: cell.walls[2] ? 1 : 0, 
                                borderLeftWidth: cell.walls[3] ? 1 : 0,
                                borderColor: isVisible ? '#DDD' : '#1e272e'
                              }]}>
                              {isVisible && (
                                <>
                                  {trail.includes(`${x},${y}`) && !(playerPos.x === x && playerPos.y === y) && <View style={[styles.trailDot, { width: cellSize * 0.2, height: cellSize * 0.2 }]} />}
                                  {playerPos.x === x && playerPos.y === y && <View style={[styles.player, { width: cellSize * 0.6, height: cellSize * 0.6, borderRadius: cellSize, backgroundColor: getThemeColor() }]} />}
                                  {isEnemy && <Text style={{fontSize: cellSize * 0.7}}>👺</Text>}
                                  {x === keyPos.x && y === keyPos.y && !hasKey && <Text style={{fontSize: cellSize * 0.6}}>🔑</Text>}
                                  {x === currentLevel.size - 1 && y === currentLevel.size - 1 && <Text style={{fontSize: cellSize * 0.6}}>{hasKey ? '🚩' : '🔒'}</Text>}
                                </>
                              )}
                            </View>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </FlingGestureHandler>
              </FlingGestureHandler>
            </FlingGestureHandler>
          </FlingGestureHandler>

          <View style={styles.footer}>
            <View style={styles.toggleContainer}><Text style={styles.toggleText}>SWIPE MODE</Text><Switch value={isGestureEnabled} onValueChange={setIsGestureEnabled} trackColor={{ true: getThemeColor() }} /></View>
            {!isGestureEnabled && (
              <View style={styles.dpad}>
                <TouchableOpacity onPress={() => movePlayer(0, -1)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: getThemeColor()}]}>▲</Text></TouchableOpacity>
                <View style={styles.row}>
                  <TouchableOpacity onPress={() => movePlayer(-1, 0)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: getThemeColor()}]}>◀</Text></TouchableOpacity>
                  <TouchableOpacity onPress={initLevel} style={[styles.navBtn, {backgroundColor: '#FF4757'}]}><Text style={[styles.navBtnText, {color: '#FFF'}]}>↻</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => movePlayer(1, 0)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: getThemeColor()}]}>▶</Text></TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => movePlayer(0, 1)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: getThemeColor()}]}>▼</Text></TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        <Modal visible={isDevMenuVisible} transparent animationType="fade">
          <View style={styles.devOverlay}>
            <SafeAreaView style={{ flex: 1, padding: 20, alignItems: 'center' }}>
              <Text style={styles.devTitle}>DEV BACKDOOR</Text>
              <View style={styles.devGrid}>{LEVELS.map((lvl, index) => (<TouchableOpacity key={lvl.id} style={[styles.devLevelBtn, { borderColor: levelIdx === index ? '#FF4757' : '#E2E8F0', backgroundColor: levelIdx === index ? '#FFF' : 'transparent' }]} onPress={() => { setLevelIdx(index); setIsDevMenuVisible(false); }}><Text style={styles.devLevelText}>{lvl.id}</Text></TouchableOpacity>))}</View>
              <TouchableOpacity style={styles.closeDevBtn} onPress={() => setIsDevMenuVisible(false)}><Text style={{ color: '#FFF', fontWeight: 'bold' }}>CANCEL</Text></TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
