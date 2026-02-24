import { StyleSheet, Dimensions } from 'react-native';

export const WINDOW_WIDTH = Dimensions.get('window').width;

export const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#0A0A0A' }, // Ultra dark background
  container: { flex: 1, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 20 },
  topSection: { width: '100%', alignItems: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '90%', marginBottom: 10 },
  levelTitle: { fontSize: 26, fontWeight: '900', letterSpacing: 2 },
  timerWrapper: { width: '85%', height: 28, backgroundColor: '#1A1A1A', borderRadius: 14, overflow: 'hidden', justifyContent: 'center', marginTop: 10, borderWidth: 1.5, borderColor: '#333' },
  timerBar: { height: '100%', position: 'absolute', left: 0 },
  timerText: { textAlign: 'center', fontSize: 13, fontWeight: '900', color: '#FFF', zIndex: 1 },
  maze: { backgroundColor: '#000', borderWidth: 4, borderRadius: 10, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.5, shadowRadius: 10, elevation: 20 },
  row: { flexDirection: 'row' },
  cell: { justifyContent: 'center', alignItems: 'center' },
  trailDot: { borderRadius: 10, opacity: 0.6 },
  footer: { width: '100%', alignItems: 'center', paddingBottom: 10 },
  dpad: { alignItems: 'center' },
  navBtn: { width: 60, height: 60, backgroundColor: '#1A1A1A', borderRadius: 30, justifyContent: 'center', alignItems: 'center', margin: 4, borderWidth: 1, borderColor: '#333' },
  navBtnText: { fontSize: 24, fontWeight: 'bold' },
  chip: { position: 'absolute', top: 50, alignSelf: 'center', backgroundColor: '#FFF', paddingHorizontal: 25, paddingVertical: 12, borderRadius: 25, zIndex: 100 },
  chipText: { color: '#000', fontWeight: 'bold' },
  devOverlay: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.95)' },
  devTitle: { fontSize: 32, color: '#FFF', fontWeight: 'bold', textAlign: 'center', marginVertical: 30 },
  skinGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', padding: 10 },
  skinCard: { width: '40%', margin: 10, backgroundColor: '#111', borderRadius: 15, borderWidth: 2, alignItems: 'center', padding: 20 },
  skinName: { color: '#FFF', marginTop: 10, fontWeight: '600' },
  closeDevBtn: { margin: 20, backgroundColor: '#FF4757', padding: 18, borderRadius: 12, alignItems: 'center' },
  toggleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 15 },
  toggleText: { marginRight: 10, fontWeight: 'bold', color: '#AAA', fontSize: 13 }
});
