import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  Alert,
  Switch,
  SafeAreaView,
  StatusBar,
  Modal,
  Animated,
  ScrollView,
} from 'react-native';
import {
  GestureHandlerRootView,
  FlingGestureHandler,
  Directions,
  State,
} from 'react-native-gesture-handler';
import { Audio } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { styles, WINDOW_WIDTH } from './Styles';

const SKINS = [
  { id: 'default', icon: '⚪', levelReq: 0, name: 'Marble' },
  { id: 'ninja',   icon: '🥷', levelReq: 3, name: 'Ninja' },
  { id: 'alien',   icon: '👽', levelReq: 7, name: 'Visitor' },
  { id: 'robot',   icon: '🤖', levelReq: 12, name: 'Android' },
  { id: 'demon',   icon: '😈', levelReq: 17, name: 'Imp' },
  { id: 'god',     icon: '👑', levelReq: 19, name: 'Divinity' },
];

const LEVELS = [
  { id: 1,  size: 5,  title: 'TODDLER',    speed: 600 },
  { id: 2,  size: 6,  title: 'NOVICE',     speed: 550 },
  { id: 3,  size: 7,  title: 'EXPLORER',   speed: 500 },
  { id: 4,  size: 8,  title: 'SCOUT',      speed: 500 },
  { id: 5,  size: 8,  title: 'APPRENTICE', speed: 450 },
  { id: 6,  size: 9,  title: 'AMATEUR',    speed: 450 },
  { id: 7,  size: 10, title: 'HIKER',      speed: 400 },
  { id: 8,  size: 11, title: 'NAVIGATOR',  speed: 400 },
  { id: 9,  size: 12, title: 'PATHFINDER', speed: 350 },
  { id: 10, size: 13, title: 'EXPERT',     speed: 350 },
  { id: 11, size: 14, title: 'STRATEGIST', speed: 300 },
  { id: 12, size: 15, title: 'RANGER',     speed: 300 },
  { id: 13, size: 16, title: 'CHAMPION',   speed: 250 },
  { id: 14, size: 17, title: 'MASTER',     speed: 250 },
  { id: 15, size: 18, title: 'VANGUARD',   speed: 200 },
  { id: 16, size: 19, title: 'WARRIOR',    speed: 200 },
  { id: 17, size: 20, title: 'ORACLE',     speed: 180 },
  { id: 18, size: 21, title: 'LEGEND',     speed: 180 },
  { id: 19, size: 22, title: 'MYTHIC',     speed: 150 },
  { id: 20, size: 23, title: 'MAZE GOD',   speed: 120 },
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
  const [unlockedSkins, setUnlockedSkins] = useState(['default']);
  const [selectedSkin, setSelectedSkin] = useState(SKINS[0]);
  const [isSkinMenuVisible, setIsSkinMenuVisible] = useState(false);
  const [isDevMenuVisible, setIsDevMenuVisible] = useState(false);
  const [enemies, setEnemies] = useState([]);
  const [showChip, setShowChip] = useState(false);
  
  const chipAnim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(null);
  const slideSound = useRef(null);
  const thudSound = useRef(null);
  const victorySound = useRef(null);

  const currentLevel = LEVELS[levelIdx];
  const cellSize = (WINDOW_WIDTH - 60) / currentLevel.size;

  const themeColor = useMemo(() => {
    if (levelIdx < 5) return '#00D2D3';
    if (levelIdx < 10) return '#1DD1A1';
    if (levelIdx < 15) return '#FF9F43';
    return '#FF4757';
  }, [levelIdx]);

  const nextUnlock = useMemo(() => {
    const next = SKINS.find(s => !unlockedSkins.includes(s.id));
    if (!next) return null;
    return { ...next, levelsLeft: next.levelReq - levelIdx };
  }, [levelIdx, unlockedSkins]);

  // Load Persisted Data
  useEffect(() => {
    const loadData = async () => {
      const savedLevel = await AsyncStorage.getItem('@level_idx');
      if (savedLevel) setLevelIdx(parseInt(savedLevel));
      const savedSkins = await AsyncStorage.getItem('@unlocked_skins');
      if (savedSkins) setUnlockedSkins(JSON.parse(savedSkins));
    };
    loadData();
  }, []);

  // Audio Loading
  useEffect(() => {
    async function loadAudio() {
      try {
        const { sound: s1 } = await Audio.Sound.createAsync(require('./assets/slide.wav'));
        const { sound: s2 } = await Audio.Sound.createAsync(require('./assets/thud.wav'));
        const { sound: s3 } = await Audio.Sound.createAsync(require('./assets/victory.wav'));
        slideSound.current = s1; 
        thudSound.current = s2; 
        victorySound.current = s3;
      } catch (e) { console.log('Audio error:', e); }
    }
    loadAudio();
    return () => {
      slideSound.current?.unloadAsync();
      thudSound.current?.unloadAsync();
      victorySound.current?.unloadAsync();
    };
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

  // Enemy Logic
  useEffect(() => {
    if (!isActive || grid.length === 0) return;
    const hazardInterval = setInterval(() => {
      setEnemies(prev => prev.map(enemy => {
        let nextX = enemy.x + enemy.dx;
        let nextY = enemy.y + enemy.dy;
        if (nextX < 0 || nextX >= currentLevel.size || nextY < 0 || nextY >= currentLevel.size) {
          return { ...enemy, dx: -enemy.dx, dy: -enemy.dy };
        }
        const cell = grid[enemy.y][enemy.x];
        const hitWall = (enemy.dy === -1 && cell.walls[0]) || (enemy.dx === 1 && cell.walls[1]) || (enemy.dy === 1 && cell.walls[2]) || (enemy.dx === -1 && cell.walls[3]);
        if (hitWall) return { ...enemy, dx: -enemy.dx, dy: -enemy.dy };
        return { ...enemy, x: nextX, y: nextY };
      }));
    }, currentLevel.speed);
    return () => clearInterval(hazardInterval);
  }, [isActive, grid, currentLevel]);

  // Collision Logic
  useEffect(() => {
    if (enemies.some(e => e.x === playerPos.x && e.y === playerPos.y)) {
      playSfx(thudSound);
      setIsActive(false);
      Alert.alert("CAUGHT! 👺", "The guards caught you!", [
        { text: "RETRY", onPress: () => {
          setPlayerPos({ x: 0, y: 0 });
          setTrail(["0,0"]);
          setIsActive(true);
        }}
      ]);
    }
  }, [playerPos, enemies]);

  const initLevel = async () => {
    const newlyUnlocked = SKINS.find(s => s.levelReq <= levelIdx && !unlockedSkins.includes(s.id));
    if (newlyUnlocked) {
      const updatedSkins = [...unlockedSkins, newlyUnlocked.id];
      setUnlockedSkins(updatedSkins);
      await AsyncStorage.setItem('@unlocked_skins', JSON.stringify(updatedSkins));
    }
    await AsyncStorage.setItem('@level_idx', levelIdx.toString());

    setIsActive(false);
    setSeconds(0);
    setHasKey(levelIdx < 4);

    const size = currentLevel.size;
    let newGrid = Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => ({
        x, y, visited: false, walls: [true, true, true, true]
      }))
    );

    // Recursive Backtracker Maze Gen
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

    setEnemies(levelIdx >= 4 ? [{ x: size - 1, y: 1, dx: 0, dy: 1 }] : []);
    setKeyPos(levelIdx >= 4 ? { x: 0, y: size - 1 } : { x: -1, y: -1 });
    setGrid(newGrid);
    setPlayerPos({ x: 0, y: 0 });
    setTrail(["0,0"]);
    setIsActive(true);

    setShowChip(true);
    Animated.sequence([
      Animated.timing(chipAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(1000),
      Animated.timing(chipAnim, { toValue: 0, duration: 400, useNativeDriver: true })
    ]).start(() => setShowChip(false));
  };

  const playSfx = async (ref) => { try { await ref.current?.replayAsync(); } catch {} };

  const movePlayer = (dx, dy) => {
    if (!isActive) return;
    let curX = playerPos.x;
    let curY = playerPos.y;
    let newTrail = [...trail];
    let moved = false;
    let pickedUpKey = hasKey;

    while (true) {
      const cell = grid[curY]?.[curX];
      if (!cell || (dy === -1 && cell.walls[0]) || (dx === 1 && cell.walls[1]) || (dy === 1 && cell.walls[2]) || (dx === -1 && cell.walls[3])) break;
      if (moved && ((dy !== 0 && (!cell.walls[1] || !cell.walls[3])) || (dx !== 0 && (!cell.walls[0] || !cell.walls[2])))) break;

      curX += dx;
      curY += dy;
      moved = true;
      newTrail.push(`${curX},${curY}`);
      if (curX === keyPos.x && curY === keyPos.y) pickedUpKey = true;
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) break;
    }

    if (moved) {
      playSfx(slideSound);
      setPlayerPos({ x: curX, y: curY });
      setHasKey(pickedUpKey);
      setTrail([...new Set(newTrail)]);
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1 && pickedUpKey) {
        setIsActive(false);
        playSfx(victorySound);
        Alert.alert("VICTORY! 🌟", "Level Cleared!", [{ text: "NEXT", onPress: () => setLevelIdx(prev => Math.min(prev + 1, LEVELS.length - 1)) }]);
      }
    }
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        {showChip && (
          <Animated.View style={[styles.chip, { opacity: chipAnim, transform: [{ translateY: chipAnim.interpolate({ inputRange: [0,1], outputRange: [-50, 20]}) }] }]}>
            <Text style={styles.chipText}>🚀 {currentLevel.title} START!</Text>
          </Animated.View>
        )}
        <View style={styles.container}>
          <View style={styles.topSection}>
            <View style={styles.headerRow}>
              <TouchableOpacity onPress={() => setIsSkinMenuVisible(true)} style={styles.skinBtn}><Text style={{fontSize: 24}}>{selectedSkin.icon}</Text></TouchableOpacity>
              <TouchableOpacity onLongPress={() => setIsDevMenuVisible(true)}><Text style={[styles.levelTitle, { color: themeColor }]}>{currentLevel.title}</Text></TouchableOpacity>
              <View style={{width: 40}} />
            </View>
            {nextUnlock && (
              <View style={styles.unlockCard}>
                <Text style={styles.unlockText}>NEXT: {nextUnlock.icon} in {nextUnlock.levelsLeft} levels</Text>
                <View style={styles.progBarBg}><View style={[styles.progBarFill, { backgroundColor: themeColor, width: `${(levelIdx / nextUnlock.levelReq) * 100}%` }]} /></View>
              </View>
            )}
            <View style={styles.statRow}>
              <View style={styles.statCard}><Text style={styles.statLabel}>TIME</Text><Text style={styles.statValue}>{seconds}s</Text></View>
              <View style={styles.statCard}><Text style={styles.statLabel}>GOAL</Text><Text style={styles.statValue}>{hasKey ? '🚩' : '🔑'}</Text></View>
            </View>
          </View>

          <FlingGestureHandler direction={Directions.UP} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(0, -1)}>
          <FlingGestureHandler direction={Directions.DOWN} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(0, 1)}>
          <FlingGestureHandler direction={Directions.LEFT} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(-1, 0)}>
          <FlingGestureHandler direction={Directions.RIGHT} onHandlerStateChange={e => e.nativeEvent.state === State.ACTIVE && isGestureEnabled && movePlayer(1, 0)}>
            <View style={[styles.maze, { borderColor: themeColor }]}>
              {grid.map((row, y) => (
                <View key={`row-${y}`} style={styles.row}>
                  {row.map((cell, x) => {
                    const isVisible = levelIdx < 9 || Math.hypot(playerPos.x - x, playerPos.y - y) < 3.2 || trail.includes(`${x},${y}`);
                    const isPlayer = playerPos.x === x && playerPos.y === y;
                    const isEnemy = enemies.some(e => e.x === x && e.y === y);
                    return (
                      <View key={`${x}-${y}`} style={[styles.cell, { width: cellSize, height: cellSize, backgroundColor: isVisible ? '#FFF' : '#2D3436', borderTopWidth: cell.walls[0]?1:0, borderRightWidth: cell.walls[1]?1:0, borderBottomWidth: cell.walls[2]?1:0, borderLeftWidth: cell.walls[3]?1:0, borderColor: isVisible ? '#DDD' : '#1e272e' }]}>
                        {isVisible && (
                          <>
                            {trail.includes(`${x},${y}`) && !isPlayer && <View style={[styles.trailDot, { width: cellSize*0.2, height: cellSize*0.2 }]} />}
                            {isPlayer && <Text style={{ fontSize: cellSize*0.8, textAlign: 'center' }}>{selectedSkin.icon}</Text>}
                            {isEnemy && <Text style={{ fontSize: cellSize*0.7, textAlign: 'center' }}>👺</Text>}
                            {x === keyPos.x && y === keyPos.y && !hasKey && <Text style={{ fontSize: cellSize*0.6, textAlign: 'center' }}>🔑</Text>}
                            {x === currentLevel.size - 1 && y === currentLevel.size - 1 && <Text style={{ fontSize: cellSize*0.6, textAlign: 'center' }}>{hasKey ? '🚩' : '🔒'}</Text>}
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
            <View style={styles.toggleContainer}><Text style={styles.toggleText}>SWIPE MODE</Text><Switch value={isGestureEnabled} onValueChange={setIsGestureEnabled} trackColor={{ true: themeColor }} /></View>
            {!isGestureEnabled && (
              <View style={styles.dpad}>
                <TouchableOpacity onPress={() => movePlayer(0, -1)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: themeColor}]}>▲</Text></TouchableOpacity>
                <View style={styles.row}>
                  <TouchableOpacity onPress={() => movePlayer(-1, 0)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: themeColor}]}>◀</Text></TouchableOpacity>
                  <TouchableOpacity onPress={initLevel} style={[styles.navBtn, {backgroundColor: '#FF4757'}]}><Text style={[styles.navBtnText, {color: '#FFF'}]}>↻</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => movePlayer(1, 0)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: themeColor}]}>▶</Text></TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => movePlayer(0, 1)} style={styles.navBtn}><Text style={[styles.navBtnText, {color: themeColor}]}>▼</Text></TouchableOpacity>
              </View>
            )}
          </View>
        </View>

        {/* MODALS (Skins & Dev) */}
        <Modal visible={isSkinMenuVisible} transparent animationType="slide">
          <View style={styles.devOverlay}>
            <SafeAreaView style={{ flex: 1, padding: 20 }}>
              <Text style={styles.devTitle}>WARDROBE</Text>
              <ScrollView contentContainerStyle={styles.skinGrid}>
                {SKINS.map(skin => (
                  <TouchableOpacity key={skin.id} disabled={!unlockedSkins.includes(skin.id)} onPress={() => { setSelectedSkin(skin); setIsSkinMenuVisible(false); }} style={[styles.skinCard, { opacity: unlockedSkins.includes(skin.id) ? 1 : 0.4, borderColor: selectedSkin.id === skin.id ? '#1DD1A1' : '#444' }]}>
                    <Text style={{fontSize: 40}}>{unlockedSkins.includes(skin.id) ? skin.icon : '❓'}</Text>
                    <Text style={styles.skinName}>{unlockedSkins.includes(skin.id) ? skin.name : 'Locked'}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.closeDevBtn} onPress={() => setIsSkinMenuVisible(false)}><Text style={{ color: '#FFF' }}>BACK</Text></TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
