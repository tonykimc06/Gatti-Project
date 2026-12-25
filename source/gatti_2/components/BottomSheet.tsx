import { PropsWithChildren } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radii } from '@/constants/theme';
type Props = PropsWithChildren<{ visible: boolean; onClose: () => void }>;
export function BottomSheet({ visible, onClose, children }: Props) {
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}><View style={styles.overlay}><Pressable style={styles.backdrop} onPress={onClose}/><View style={styles.sheet}><View style={styles.handle}/><ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetContent}>{children}</ScrollView></View></View></Modal>;
}
const styles=StyleSheet.create({ overlay:{flex:1,justifyContent:'flex-end'}, backdrop:{...StyleSheet.absoluteFillObject,backgroundColor:'rgba(0,0,0,0.62)'}, sheet:{maxHeight:'88%',borderTopLeftRadius:radii.xl,borderTopRightRadius:radii.xl,backgroundColor:'#111',borderWidth:1,borderColor:colors.borderStrong,paddingHorizontal:24,paddingTop:18,paddingBottom:12}, handle:{width:48,height:6,borderRadius:3,alignSelf:'center',backgroundColor:'rgba(255,255,255,0.24)',marginBottom:24}, sheetContent:{paddingBottom:24} });
