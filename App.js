import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, Dimensions, Alert, Switch, SafeAreaView, StatusBar, Modal } from 'react-native';
import { GestureHandlerRootView, FlingGestureHandler, Directions, State } from 'react-native-gesture-handler';
import { Audio } from 'expo-av';

const WINDOW_WIDTH = Dimensions.get('window').width;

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
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [bestTimes, setBestTimes] = useState({});
  const [isDevMenuVisible, setIsDevMenuVisible] = useState(false);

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
    return () => {
      slideSound.current?.unloadAsync(); thudSound.current?.unloadAsync(); victorySound.current?.unloadAsync();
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

  const initLevel = () => {
    setIsActive(false); setSeconds(0); setMoves(0); setHasKey(false);
    const size = currentLevel.size;
    
    // MAZE GENERATION: Recursive Backtracker (Guarantees Valid Solvable Puzzles)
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

    if (levelIdx >= 4) {
      setKeyPos({ x: 0, y: size - 1 });
    } else {
      setKeyPos({ x: -1, y: -1 });
      setHasKey(true);
    }

    setGrid(newGrid); setPlayerPos({ x: 0, y: 0 }); setTrail(["0,0"]); setIsActive(true);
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
    let collectedKey = false;

    // Movement Loop
    while (true) {
      const cell = grid[curY][curX];
      
      // 1. STOP if hit a physical wall in the intended direction
      if ((dy === -1 && cell.walls[0]) || (dx === 1 && cell.walls[1]) || 
          (dy === 1 && cell.walls[2]) || (dx === -1 && cell.walls[3])) {
        if (moved) playSfx(thudSound);
        break;
      }

      // 2. STOP if at an intersection/opening (unless it's the very first step)
      if (moved) {
        const canMoveLeftOrRight = (!cell.walls[3] || !cell.walls[1]);
        const canMoveUpOrDown = (!cell.walls[0] || !cell.walls[2]);
        
        // If moving vertically, stop if a horizontal path opens up
        if (dy !== 0 && canMoveLeftOrRight) break;
        // If moving horizontally, stop if a vertical path opens up
        if (dx !== 0 && canMoveUpOrDown) break;
      }

      curX += dx; curY += dy;
      moved = true;
      newTrail.push(`${curX},${curY}`);

      if (curX === keyPos.x && curY === keyPos.y && !hasKey) collectedKey = true;
      if (curX === currentLevel.size - 1 && curY === currentLevel.size - 1) break;
    }

    if (moved) {
      playSfx(slideSound);
      if (collectedKey) setHasKey(true);
      
      const isAtExit = curX === currentLevel.size - 1 && curY === currentLevel.size - 1;
      
      if (isAtExit && (hasKey || collectedKey)) {
        playSfx(victorySound);
        setPlayerPos({ x: curX, y: curY });
        handleWin();
      } else {
        if (isAtExit && !hasKey) playSfx(thudSound);
        setMoves(m => m + 1);
        setPlayerPos({ x: curX, y: curY });
        setTrail([...new Set(newTrail)]);
      }
    }
  };

  const handleWin = () => {
    setIsActive(false);
    const isNewBest = !bestTimes[levelIdx] || seconds < bestTimes[levelIdx];
    if (isNewBest) setBestTimes(prev => ({...prev, [levelIdx]: seconds}));
    Alert.alert("VICTORY! 🌟", `Level ${levelIdx + 1} Cleared!`, [
      { text: "NEXT LEVEL", onPress: () => setLevelIdx((levelIdx + 1) % LEVELS.length) }
    ]);
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.container}>
        
        <View style={styles.topSection}>
          <TouchableOpacity onLongPress={() => setIsDevMenuVisible(true)} delayLongPress={2000}>
            <Text style={[styles.levelTitle, { color: getThemeColor() }]}>{currentLevel.title}</Text>
          </TouchableOpacity>
          <View style={styles.statRow}>
            <View style={styles.statCard}><Text style={styles.statLabel}>TIME</Text><Text style={styles.statValue}>{seconds}s</Text></View>
            <View style={styles.statCard}><Text style={styles.statLabel}>GOAL</Text><Text style={styles.statValue}>{hasKey ? '🚩' : '🔑'}</Text></View>
            <View style={styles.statCard}><Text style={styles.statLabel}>BEST</Text><Text style={styles.statValue}>{bestTimes[levelIdx] || '--'}s</Text></View>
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
                        
                        return (
                          <View key={x} style={[styles.cell, { 
                            width: cellSize, height: cellSize,
                            backgroundColor: isVisible ? '#FFF' : '#E2E8F0',
                            borderTopWidth: cell.walls[0] ? Math.max(cellSize * 0.1, 1) : 0, 
                            borderRightWidth: cell.walls[1] ? Math.max(cellSize * 0.1, 1) : 0,
                            borderBottomWidth: cell.walls[2] ? Math.max(cellSize * 0.1, 1) : 0, 
                            borderLeftWidth: cell.walls[3] ? Math.max(cellSize * 0.1, 1) : 0,
                            borderColor: isVisible ? '#E2E8F0' : '#CBD5E0',
                          }]}>
                            {isVisible && (
                              <>
                                {trail.includes(`${x},${y}`) && !(playerPos.x === x && playerPos.y === y) && (
                                  <View style={[styles.trailDot, { width: cellSize * 0.2, height: cellSize * 0.2 }]} />
                                )}
                                {playerPos.x === x && playerPos.y === y && <View style={[styles.player, { width: cellSize * 0.6, height: cellSize * 0.6, borderRadius: cellSize }]} />}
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
          <View style={styles.toggleContainer}>
            <Text style={[styles.toggleText, { color: getThemeColor() }]}>SWIPE</Text>
            <Switch value={isGestureEnabled} onValueChange={setIsGestureEnabled} trackColor={{ false: "#D1D1D1", true: getThemeColor() }} thumbColor="#FFF" />
          </View>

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

        <Modal visible={isDevMenuVisible} transparent animationType="fade">
          <View style={styles.devOverlay}>
            <SafeAreaView style={{ flex: 1, padding: 20, alignItems: 'center' }}>
              <Text style={styles.devTitle}>DEV BACKDOOR</Text>
              <View style={styles.devGrid}>
                {LEVELS.map((lvl, index) => (
                  <TouchableOpacity 
                    key={lvl.id} 
                    style={[styles.devLevelBtn, { borderColor: levelIdx === index ? '#FF4757' : '#E2E8F0' }]}
                    onPress={() => { setLevelIdx(index); setIsDevMenuVisible(false); }}
                  >
                    <Text style={styles.devLevelText}>{lvl.id}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={styles.closeDevBtn} onPress={() => setIsDevMenuVisible(false)}>
                <Text style={{ color: '#FFF', fontWeight: 'bold' }}>CANCEL</Text>
              </TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>

      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FF', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  topSection: { width: '100%', alignItems: 'center' },
  levelTitle: { fontSize: 32, fontWeight: '900', letterSpacing: 1, marginBottom: 10 },
  statRow: { flexDirection: 'row', gap: 10 },
  statCard: { backgroundColor: '#FFF', padding: 10, borderRadius: 15, minWidth: 80, alignItems: 'center', elevation: 4, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 5 },
  statLabel: { color: '#A0AEC0', fontSize: 10, fontWeight: 'bold' },
  statValue: { color: '#2D3748', fontSize: 18, fontWeight: '900' },
  maze: { backgroundColor: '#FFF', borderRadius: 10, borderWidth: 5, overflow: 'hidden', elevation: 10 },
  row: { flexDirection: 'row' },
  cell: { justifyContent: 'center', alignItems: 'center' },
  player: { backgroundColor: '#FF4757', elevation: 5 },
  trailDot: { backgroundColor: 'rgba(0, 210, 211, 0.4)', borderRadius: 50 },
  footer: { width: '100%', alignItems: 'center', paddingBottom: 10 },
  toggleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, backgroundColor: '#FFF', paddingHorizontal: 15, paddingVertical: 8, borderRadius: 25, elevation: 2 },
  toggleText: { fontSize: 12, fontWeight: '900', marginRight: 10 },
  dpad: { alignItems: 'center' },
  navBtn: { backgroundColor: '#FFF', width: 58, height: 58, borderRadius: 18, justifyContent: 'center', alignItems: 'center', margin: 3, elevation: 3 },
  navBtnText: { fontSize: 24, fontWeight: 'bold' },
  devOverlay: { flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.98)', justifyContent: 'center' },
  devTitle: { fontSize: 24, fontWeight: '900', color: '#2D3748', marginBottom: 20 },
  devGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingHorizontal: 20 },
  devLevelBtn: { width: 50, height: 50, borderRadius: 12, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', borderWidth: 2, elevation: 2 },
  devLevelText: { fontSize: 16, fontWeight: 'bold', color: '#2D3748' },
  closeDevBtn: { marginTop: 40, backgroundColor: '#2D3748', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 25 },
});
