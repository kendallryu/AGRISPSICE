import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Camera, useCameraDevices } from 'react-native-vision-camera';
import { useGarlicClassifier } from '../hooks/useGarlicClassifier';

interface CameraViewProps {
  active: boolean;
  onToggle: () => void;
}

const CameraView: React.FC<CameraViewProps> = ({ active, onToggle }) => {
  const { hasPermission, cameraRef, prediction, scan } = useGarlicClassifier(active);
  const devices = useCameraDevices();
  const device = Array.isArray(devices)
    ? devices.find((d) => d.position === 'back') || devices.find((d) => d.position === 'front') || devices[0]
    : undefined;

  if (!hasPermission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.infoText}>Camera permission required</Text>
        <TouchableOpacity style={styles.button} onPress={onToggle}>
          <Text style={styles.buttonText}>Request Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.centered}>
        <Text style={styles.infoText}>No camera device found</Text>
      </View>
    );
  }

  if (!active) {
    return (
      <View style={styles.centered}>
        <Text style={styles.infoText}>Camera is off</Text>
        <TouchableOpacity style={styles.button} onPress={onToggle}>
          <Text style={styles.buttonText}>Start Camera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={active}
        photo={true}
      />
      <View style={styles.overlay}>
        {prediction === "No garlic seen in the camera" ? (
          <Text style={styles.predictionText}>No garlic seen in the camera</Text>
        ) : (
          <Text style={styles.predictionText}>{prediction}</Text>
        )}
        <TouchableOpacity style={styles.button} onPress={scan}>
          <Text style={styles.buttonText}>Scan</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={styles.buttonOverlay} onPress={onToggle}>
        <Text style={styles.buttonText}>{active ? 'Stop Camera' : 'Start Camera'}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#222' },
  infoText: { color: '#fff', fontSize: 18, marginBottom: 16 },
  button: { backgroundColor: '#6200ee', borderRadius: 24, paddingHorizontal: 24, paddingVertical: 12, marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  overlay: { position: 'absolute', top: 60, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 16, paddingHorizontal: 24, paddingVertical: 12 },
  predictionText: { color: '#fff', fontSize: 28, fontWeight: 'bold', textAlign: 'center' },
  buttonOverlay: { position: 'absolute', bottom: 40, alignSelf: 'center', backgroundColor: '#6200ee', borderRadius: 24, paddingHorizontal: 24, paddingVertical: 12 },
});

export default CameraView; 