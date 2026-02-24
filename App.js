import React, { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity, Text, Alert, Switch, SafeAreaView, StatusBar, Modal, Animated } from 'react-native';
import { GestureHandlerRootView, FlingGestureHandler, Directions, State } from 'react-native-gesture-handler';
import { Audio } from 'expo-av';
import { styles, WINDOW_WIDTH } from './Styles'; // Ensure Styles.js is in the same folder

const LEVELS = [
  { id: 1, size: 5, title: 'TODDLER' }, { id: 2, size: 6, title: 'NOVICE' },
  { id: 3, size: 6, title: 'EXPLORER' }, { id: 4, size: 7, title: 'SCOUT' },
  { id: 5, size: 7, title: 'APPRENTICE' }, { id: 6, size: 8, title: 'AMATEUR' },
  { id: 7, size: 8, title: 'HIKER' }, { id: 8, size: 9, title: 'NAVIGATOR' },
  { id: 9, size: 9, title: 'PATHFINDER' }, { id: 10, size: 10, title: 'EXPERT' },
  { id: 11, size: 10, title: 'STRATEGIST' }, { id: 12, size: 11, title: 'RANGER' },
  { id: 13, size: 11, title: 'CHAMPION' }, { id: 14, size: 12, title: 'MASTER' },
  { id: 15, size: 12, title: 'VANGUARD' }, { id: 16, size: 13, title: 'WARRIOR' },
  { id: 17, size: 14, title: 'ORACLE' }, { id: 18, size: 15, title: 'LEGEND' },
  { id: 19, size: 16, title: 'MYTHIC' }, { id: 20, size: 18, title: 'MAZE GOD' },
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
        const { sound: s1 } = await Audio.Sound.createAsync(require('./assets/sounds/slide.mp3'));
        const { sound: s2 } = await Audio.Sound.createAsync(require('./assets/sounds/thud.mp3'));
        const { sound: s3 } = await Audio.Sound.createAsync(require('./assets/sounds/victory.mp3'));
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

  // Fixed Hazard Loop with safety checks
  useEffect(() => {
    if (!isActive || grid.length === 0) return;

    const hazardInterval = setInterval(() => {
      setEnemies(prevEnemies => prevEnemies.map(enemy => {
        let nextX = enemy.x + enemy.dx;
        let nextY = enemy.y + enemy.dy;
        
        // Safety check to ensure grid cell exists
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
    }, 500);

    return () => clearInterval(hazardInterval);
  }, [isActive, grid]);

  // Collision Detection
  useEffect(() => {
    const hitEnemy = enemies.find(e => e.x === playerPos.x && e.y === playerPos.y);
    if (hitEnemy) {
      playSfx(thudSound);
      Alert.alert("CAUGHT! 👺", "Watch out for patrols!");
      setPlayerPos({ x: 0, y: 0 });
      setTrail(["0,0"]);
    }
  }, [playerPos, enemies]);

  const triggerChip = () => {
    setShowChip(true);
    Animated.sequence([
      Animated.timing(chipAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(1500),
      Animated.timing(chipAnim, { toValue: 0, duration: 400, useNativeDriver: true })
    ]).start(() => setShowChip(false));
  };

  const initLevel = () => {
    setIsActive(false); 
    setSeconds(0); 
    setHasKey(false);
    const size = currentLevel.size;
    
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
        stack.push(current); current = next.cell; current.visited = true;
      } else if (stack.length > 0) current = stack.pop();
      else break;
    }

    if (levelIdx >= 4) setKeyPos({ x: 0, y: size - 1 });
    else { setKeyPos({ x: -1, y: -1 }); setHasKey(true); }

    const newEnemies = [];
    if (levelIdx >= 5) newEnemies.push({ x: size - 1, y: 0, dx: 0, dy: 1 });
    if (levelIdx >= 10) newEnemies.push({ x: Math.floor(size/2), y: Math.floor(size/2), dx: 1, dy: 0 });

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
      if ((dy === -1 && cell.walls[0]) || (dx === 1 && cell.walls[1]) || 
          (dy === 1 && cell.walls[2]) || (dx === -1 && cell.walls[3])) break;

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
        Alert.alert("VICTORY! 🌟", `Level ${levelIdx + 1} Cleared!`, [
          { text: "NEXT", onPress: () => setLevelIdx((levelIdx + 1) % LEVELS.length) }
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
            <TouchableOpacity onLongPress={() => setIsDevMenuVisible(true)} delayLongPress={2000}>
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
                          const isVisible = levelIdx < 9 || dist < 3.2 || trail.includes(`${x},${y}`);
                          const isEnemy = enemies.find(e => e.x === x && e.y === y);
                          return (
                            <View key={x} style={[styles.cell, { width: cellSize, height: cellSize, backgroundColor: isVisible ? '#FFF' : '#E2E8F0', borderTopWidth: cell.walls[0] ? 1 : 0, borderRightWidth: cell.walls[1] ? 1 : 0, borderBottomWidth: cell.walls[2] ? 1 : 0, borderLeftWidth: cell.walls[3] ? 1 : 0 }]}>
                              {isVisible && (
                                <>
                                  {trail.includes(`${x},${y}`) && !(playerPos.x === x && playerPos.y === y) && <View style={[styles.trailDot, { width: cellSize * 0.2, height: cellSize * 0.2 }]} />}
                                  {playerPos.x === x && playerPos.y === y && <View style={[styles.player, { width: cellSize * 0.6, height: cellSize * 0.6, borderRadius: cellSize }]} />}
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
            <View style={styles.toggleContainer}><Text style={styles.toggleText}>SWIPE</Text><Switch value={isGestureEnabled} onValueChange={setIsGestureEnabled} trackColor={{ true: getThemeColor() }} /></View>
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
              <View style={styles.devGrid}>{LEVELS.map((lvl, index) => (<TouchableOpacity key={lvl.id} style={[styles.devLevelBtn, { borderColor: levelIdx === index ? '#FF4757' : '#E2E8F0' }]} onPress={() => { setLevelIdx(index); setIsDevMenuVisible(false); }}><Text style={styles.devLevelText}>{lvl.id}</Text></TouchableOpacity>))}</View>
              <TouchableOpacity style={styles.closeDevBtn} onPress={() => setIsDevMenuVisible(false)}><Text style={{ color: '#FFF', fontWeight: 'bold' }}>CANCEL</Text></TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
