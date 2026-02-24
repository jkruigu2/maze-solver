import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View, TouchableOpacity, Text, Alert, Switch, SafeAreaView,
  StatusBar, Modal, Animated, ScrollView
} from 'react-native';
import {
  GestureHandlerRootView, FlingGestureHandler, Directions, State,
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

const LEVELS = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  size: 5 + i, 
  title: i === 19 ? 'MAZE GOD' : i > 14 ? 'MYTHIC' : i > 9 ? 'EXPERT' : 'NOVICE',
  speed: Math.max(120, 600 - i * 25), 
}));

export default function App() {
  const [levelIdx, setLevelIdx] = useState(0);
  const [grid, setGrid] = useState([]);
  const [playerPos, setPlayerPos] = useState({ x: 0, y: 0 });
  const [keyPos, setKeyPos] = useState({ x: -1, y: -1 });
  const [timeBonusPos, setTimeBonusPos] = useState({ x: -1, y: -1 }); // New Pickup
  const [hasKey, setHasKey] = useState(false);
  const [trail, setTrail] = useState([]);
  const [enemies, setEnemies] = useState([]);
  const [isActive, setIsActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [initialTime, setInitialTime] = useState(60);
  const [isGestureEnabled, setIsGestureEnabled] = useState(false);
  const [unlockedSkins, setUnlockedSkins] = useState(['default']);
  const [selectedSkin, setSelectedSkin] = useState(SKINS[0]);
  const [isSkinMenuVisible, setIsSkinMenuVisible] = useState(false);
  const [isDevMenuVisible, setIsDevMenuVisible] = useState(false);
  const [showChip, setShowChip] = useState(false);

  const chipAnim = useRef(new Animated.Value(0)).current;
  const slideSound = useRef(null);
  const thudSound = useRef(null);
  const victorySound = useRef(null);

  const currentLevel = LEVELS[levelIdx];
  const cellSize = (WINDOW_WIDTH - 40) / currentLevel.size;

  const themeColor = useMemo(() => {
    if (levelIdx < 5) return '#00D2D3';
    if (levelIdx < 10) return '#1DD1A1';
    if (levelIdx < 15) return '#FF9F43';
    return '#FF4757';
  }, [levelIdx]);

  useEffect(() => {
    const loadData = async () => {
      const savedLvl = await AsyncStorage.getItem('@level_idx');
      const savedSkins = await AsyncStorage.getItem('@unlocked_skins');
      if (savedLvl) setLevelIdx(parseInt(savedLvl));
      if (savedSkins) setUnlockedSkins(JSON.parse(savedSkins));
    };
    loadData();
  }, []);

  useEffect(() => {
    async function loadAudio() {
      try {
        const { sound: s1 } = await Audio.Sound.createAsync(require('./assets/slide.wav'));
        const { sound: s2 } = await Audio.Sound.createAsync(require('./assets/thud.wav'));
        const { sound: s3 } = await Audio.Sound.createAsync(require('./assets/victory.wav'));
        slideSound.current = s1; thudSound.current = s2; victorySound.current = s3;
      } catch (e) { console.log('Audio missing'); }
    }
    loadAudio();
  }, []);

  useEffect(() => {
    if (isActive && timeLeft > 0) {
      const timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
      return () => clearInterval(timer);
    } else if (isActive && timeLeft === 0) {
      setIsActive(false);
      Alert.alert("OUT OF TIME! ⏰", "The maze collapsed!", [{ text: "RETRY", onPress: initLevel }]);
    }
  }, [isActive, timeLeft]);

  useEffect(() => { initLevel(); }, [levelIdx]);

  const initLevel = async () => {
    setIsActive(false);
    const size = currentLevel.size;
    
    // UPDATED TIMER LOGIC: More generous multiplier + Flat Bonus
    const timeLimit = Math.floor(size * 4.5) + 15; 
    setTimeLeft(timeLimit);
    setInitialTime(timeLimit);

    const newlyUnlocked = SKINS.find(s => s.levelReq <= levelIdx && !unlockedSkins.includes(s.id));
    if (newlyUnlocked) {
      const updated = [...unlockedSkins, newlyUnlocked.id];
      setUnlockedSkins(updated);
      await AsyncStorage.setItem('@unlocked_skins', JSON.stringify(updated));
    }
    await AsyncStorage.setItem('@level_idx', levelIdx.toString());

    let newGrid = Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => ({ x, y, visited: false, walls: [true, true, true, true] }))
    );

    const stack = [];
    let current = newGrid[0][0];
    current.visited = true;
    while (true) {
      const neighbors = [];
      if (current.y > 0 && !newGrid[current.y-1][current.x].visited) neighbors.push({ cell: newGrid[current.y-1][current.x], dir: 0 });
      if (current.x < size-1 && !newGrid[current.y][current.x+1].visited) neighbors.push({ cell: newGrid[current.y][current.x+1], dir: 1 });
      if (current.y < size-1 && !newGrid[current.y+1][current.x].visited) neighbors.push({ cell: newGrid[current.y+1][current.x], dir: 2 });
      if (current.x > 0 && !newGrid[current.y][current.x-1].visited) neighbors.push({ cell: newGrid[current.y][current.x-1], dir: 3 });

      if (neighbors.length > 0) {
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        current.walls[next.dir] = false;
        next.cell.walls[(next.dir + 2) % 4] = false;
        stack.push(current);
        current = next.cell;
        current.visited = true;
      } else if (stack.length > 0) { current = stack.pop(); } else break;
    }

    setGrid(newGrid);
    setPlayerPos({ x: 0, y: 0 });
    setTrail(["0,0"]);
    setHasKey(levelIdx < 3);
    setKeyPos(levelIdx >= 3 ? { x: 0, y: size - 1 } : { x: -1, y: -1 });
    
    // Add a random time bonus pickup location for harder levels
    if (levelIdx >= 4) {
        setTimeBonusPos({ x: size - 1, y: 0 });
    } else {
        setTimeBonusPos({ x: -1, y: -1 });
    }

    setEnemies(levelIdx >= 5 ? [{ x: size - 1, y: 1, dx: 0, dy: 1 }] : []);
    setIsActive(true);
    setShowChip(true);
    Animated.sequence([
      Animated.timing(chipAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.delay(1000),
      Animated.timing(chipAnim, { toValue: 0, duration: 400, useNativeDriver: true })
    ]).start(() => setShowChip(false));
  };

  const movePlayer = (dx, dy) => {
    if (!isActive) return;
    let curX = playerPos.x;
    let curY = playerPos.y;
    let moved = false;
    let newTrail = [...trail];
    let pickedUpKey = hasKey;
    let bonusGained = false;

    while (true) {
      const cell = grid[curY][curX];
      if ((dy === -1 && cell.walls[0]) || (dx === 1 && cell.walls[1]) || (dy === 1 && cell.walls[2]) || (dx === -1 && cell.walls[3])) break;
      if (moved && ((dy !== 0 && (!cell.walls[1] || !cell.walls[3])) || (dx !== 0 && (!cell.walls[0] || !cell.walls[2])))) break;
      
      curX += dx; curY += dy;
      moved = true;
      newTrail.push(`${curX},${curY}`);
      
      if (curX === keyPos.x && curY === keyPos.y) pickedUpKey = true;
      if (curX === timeBonusPos.x && curY === timeBonusPos.y) bonusGained = true;
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) break;
    }

    if (moved) {
      playSfx(slideSound);
      setPlayerPos({ x: curX, y: curY });
      setHasKey(pickedUpKey);
      
      if (bonusGained) {
        setTimeLeft(prev => prev + 10);
        setTimeBonusPos({ x: -1, y: -1 }); // Remove after pickup
      }

      setTrail([...new Set(newTrail)]);
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1 && pickedUpKey) {
        setIsActive(false);
        playSfx(victorySound);
        Alert.alert("VICTORY! 🌟", "Level Cleared!", [{ text: "NEXT", onPress: () => setLevelIdx(p => p + 1) }]);
      }
    }
  };

  const playSfx = async (ref) => { try { await ref.current?.replayAsync(); } catch {} };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.safeArea}>
        {showChip && (
          <Animated.View style={[styles.chip, { opacity: chipAnim, transform: [{ translateY: chipAnim.interpolate({ inputRange: [0, 1], outputRange: [-50, 20] }) }] }]}>
            <Text style={styles.chipText}>🚀 {currentLevel.title} START!</Text>
          </Animated.View>
        )}

        <View style={styles.container}>
          <View style={styles.topSection}>
            <View style={styles.headerRow}>
              <TouchableOpacity onPress={() => setIsSkinMenuVisible(true)} style={styles.skinBtn}><Text style={{fontSize: 24}}>{selectedSkin.icon}</Text></TouchableOpacity>
              <TouchableOpacity onLongPress={() => setIsDevMenuVisible(true)} delayLongPress={2000}>
                <Text style={[styles.levelTitle, { color: themeColor }]}>LVL {levelIdx + 1}</Text>
              </TouchableOpacity>
              <View style={{width: 40}} />
            </View>
            <View style={styles.timerWrapper}>
              <View style={[styles.timerBar, { width: `${Math.min((timeLeft / initialTime) * 100, 100)}%`, backgroundColor: timeLeft < 10 ? '#FF4757' : themeColor }]} />
              <Text style={styles.timerText}>{timeLeft}s</Text>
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
                    const isVisible = levelIdx < 8 || Math.hypot(playerPos.x - x, playerPos.y - y) < 3 || trail.includes(`${x},${y}`);
                    return (
                      <View key={`${x}-${y}`} style={[styles.cell, { 
                        width: cellSize, height: cellSize, 
                        backgroundColor: isVisible ? '#121212' : '#000',
                        borderTopWidth: cell.walls[0] ? 3 : 0, 
                        borderRightWidth: cell.walls[1] ? 3 : 0,
                        borderBottomWidth: cell.walls[2] ? 3 : 0, 
                        borderLeftWidth: cell.walls[3] ? 3 : 0,
                        borderColor: isVisible ? themeColor : '#333' 
                      }]}>
                        {isVisible && (
                          <>
                            {trail.includes(`${x},${y}`) && !(playerPos.x === x && playerPos.y === y) && <View style={[styles.trailDot, { width: cellSize*0.15, height: cellSize*0.15, backgroundColor: themeColor }]} />}
                            {playerPos.x === x && playerPos.y === y && <Text style={{ fontSize: cellSize*0.75 }}>{selectedSkin.icon}</Text>}
                            {enemies.some(e => e.x === x && e.y === y) && <Text style={{ fontSize: cellSize*0.7 }}>👺</Text>}
                            {x === keyPos.x && y === keyPos.y && !hasKey && <Text style={{ fontSize: cellSize*0.6 }}>🔑</Text>}
                            {x === timeBonusPos.x && y === timeBonusPos.y && <Text style={{ fontSize: cellSize*0.6 }}>⏱️</Text>}
                            {x === currentLevel.size - 1 && y === currentLevel.size - 1 && <Text style={{ fontSize: cellSize*0.6 }}>{hasKey ? '🚩' : '🔒'}</Text>}
                          </>
                        )}
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </FlingGestureHandler></FlingGestureHandler></FlingGestureHandler></FlingGestureHandler>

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

        {/* MODALS */}
        <Modal visible={isSkinMenuVisible} transparent animationType="slide">
          <View style={styles.devOverlay}>
            <SafeAreaView style={{ flex: 1 }}>
              <Text style={styles.devTitle}>WARDROBE</Text>
              <ScrollView contentContainerStyle={styles.skinGrid}>
                {SKINS.map(skin => (
                  <TouchableOpacity key={skin.id} disabled={!unlockedSkins.includes(skin.id)} onPress={() => { setSelectedSkin(skin); setIsSkinMenuVisible(false); }} style={[styles.skinCard, { opacity: unlockedSkins.includes(skin.id) ? 1 : 0.4, borderColor: selectedSkin.id === skin.id ? '#1DD1A1' : '#444' }]}>
                    <Text style={{fontSize: 40}}>{unlockedSkins.includes(skin.id) ? skin.icon : '❓'}</Text>
                    <Text style={styles.skinName}>{unlockedSkins.includes(skin.id) ? skin.name : `Lvl ${skin.levelReq}`}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.closeDevBtn} onPress={() => setIsSkinMenuVisible(false)}><Text style={{ color: '#FFF', fontWeight: 'bold' }}>BACK</Text></TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>

        <Modal visible={isDevMenuVisible} transparent animationType="fade">
          <View style={styles.devOverlay}>
            <SafeAreaView style={{ flex: 1, padding: 20 }}>
              <Text style={styles.devTitle}>WARP GATE</Text>
              <ScrollView contentContainerStyle={styles.skinGrid}>
                {LEVELS.map((lvl, idx) => (
                  <TouchableOpacity key={lvl.id} style={[styles.skinCard, { width: 70, height: 70, borderColor: levelIdx === idx ? '#FF4757' : '#444' }]} onPress={() => { setLevelIdx(idx); setIsDevMenuVisible(false); }}>
                    <Text style={{color: '#FFF', fontWeight: 'bold'}}>{lvl.id}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              <TouchableOpacity style={styles.closeDevBtn} onPress={() => setIsDevMenuVisible(false)}><Text style={{ color: '#FFF', fontWeight: 'bold' }}>CANCEL</Text></TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}
