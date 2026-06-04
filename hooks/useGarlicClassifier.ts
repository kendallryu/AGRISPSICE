import { useEffect, useRef, useState } from 'react';
import { Camera } from 'react-native-vision-camera';
import ImageResizer from 'react-native-image-resizer';
import { Platform } from 'react-native';
import RNFS from 'react-native-fs';
import { Buffer } from 'buffer';
import { RealTFLiteModel, GarlicSize } from '../models/RealTFLiteModel';
import { MockTFLiteModel } from '../models/MockTFLiteModel';

const MOCK_MODE = false; // Set to true for development/testing

export function useGarlicClassifier(active: boolean) {
  const [hasPermission, setHasPermission] = useState(false);
  const [prediction, setPrediction] = useState<GarlicSize>('Medium');
  const cameraRef = useRef<Camera>(null);
  const modelRef = useRef<RealTFLiteModel | MockTFLiteModel | null>(null);

  // Request camera permission ONCE on mount
  useEffect(() => {
    (async () => {
      const status = await Camera.requestCameraPermission();
      console.log('[Camera Permission Status]', status);
      setHasPermission(status === 'authorized');
    })();
  }, []);

  // Load the model on mount
  useEffect(() => {
    let isMounted = true;
    (async () => {
      if (MOCK_MODE) {
        const model = new MockTFLiteModel();
        await model.load();
        if (isMounted) modelRef.current = model;
      } else {
        const model = new RealTFLiteModel();
        await model.load();
        if (isMounted) modelRef.current = model;
      }
    })();
    return () => {
      isMounted = false;
      modelRef.current = null;
    };
  }, []);

  // Predict at intervals when camera is active

  // Button-triggered scan function
  const scan = async () => {
    if (!cameraRef.current || !modelRef.current) return;
    try {
      const photo = await cameraRef.current.takePhoto({
        qualityPrioritization: 'quality',
        flash: 'off',
        skipMetadata: true,
      });

      // 1. Resize the image to 224x224
      const resizedImage = await ImageResizer.createResizedImage(
        photo.path,
        224,
        224,
        'JPEG',
        100
      );

      // 2. Read the resized image as base64
      const base64 = await RNFS.readFile(resizedImage.uri, 'base64');

      // 3. Convert base64 to Uint8Array (not true RGB, but avoids string/object error)
      const byteArray = Buffer.from(base64, 'base64');

      // 4. Pass to model (wrap in array)
      const pred = modelRef.current.predict(new Uint8Array(byteArray));
      setPrediction(pred);
    } catch (e) {
      console.error('Scan error:', e);
    }
  };

  return {
    prediction,
    cameraRef,
    hasPermission,
    scan,
  };
} 