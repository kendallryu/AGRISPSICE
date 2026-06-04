import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, TouchableOpacity, Text, ActivityIndicator, Image, Alert, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Camera, useCameraDevices, PhotoFile } from 'react-native-vision-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { RoboflowModel } from './models/RoboflowModel';
import { GarlicQuality } from './models/MockTFLiteModel';
import { NetworkService, NetworkStatus } from './services/NetworkService';
import { ClassificationHistoryService, ClassificationHistory } from './services/ClassificationHistoryService';
import { ROBOFLOW_CONFIG } from './config/roboflow';


type AppScreen = 'splash' | 'homepage' | 'instructions' | 'frontScan' | 'frontProceed' | 'backScan' | 'backProceed' | 'processing' | 'warning' | 'groupResult' | 'batchSummary' | 'snapTips' | 'offlineCheck' | 'classificationHistory';
type ScanSide = 'front' | 'back';

interface GroupResult {
  front: GarlicQuality | null;
  back: GarlicQuality | null;
  processed: boolean;
}

interface BatchResults {
  classA: number;
  classB: number;
  classC: number;
  overallClass: GarlicQuality;
}

export default function App() {
  // Screen state
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('splash');
  const [isFirstTime, setIsFirstTime] = useState(true);
  
  // Camera state
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [availableDevices, setAvailableDevices] = useState<any[]>([]);
  const cameraRef = useRef<Camera>(null);
  const devices = useCameraDevices();
  const device = Array.isArray(devices)
    ? devices.find((d) => d.position === 'back') || devices.find((d) => d.position === 'front') || devices[0]
    : undefined;
  
  // Model state
  const [loading, setLoading] = useState(true);
  const [modelType, setModelType] = useState<'roboflow' | 'mock' | null>(null);
  const modelRef = useRef<any>(null);
  
  // Scan state
  const [currentGroup, setCurrentGroup] = useState(1);
  const [currentSide, setCurrentSide] = useState<ScanSide>('front');
  const [capturedPhoto, setCapturedPhoto] = useState<PhotoFile | null>(null);
  const [groupResults, setGroupResults] = useState<GroupResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [batchResults, setBatchResults] = useState<BatchResults | null>(null);
  
  // Network status state
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>({
    isConnected: false,
    type: null,
    isInternetReachable: false
  });
  
  // Classification history state
  const [classificationHistory, setClassificationHistory] = useState<ClassificationHistory[]>([]);

  function isPermissionGranted(status: string | boolean | undefined) {
    return status === 'authorized' || status === 'granted' || status === true;
  }

  // Request camera permission on mount
  useEffect(() => {
    (async () => {
      try {
        const cameraStatus = await Camera.requestCameraPermission();
        const devices = await Camera.getAvailableCameraDevices();
        setAvailableDevices(devices);
        console.log('Available camera devices:', devices);
        console.log('Camera permission status:', cameraStatus);
        if (isPermissionGranted(cameraStatus)) {
          setHasPermission(true);
          setPermissionError(null);
        } else {
          setHasPermission(false);
          setPermissionError('Camera permission denied.');
        }
      } catch (e) {
        setHasPermission(false);
        setPermissionError('Error requesting camera permission.');
      }
    })();
  }, []);

  // Load the Roboflow model and classification history
  useEffect(() => {
    const initializeApp = async () => {
      try {
        // Use Roboflow model since API is working
        const model = new RoboflowModel();
        await model.load();
        modelRef.current = model;
        setModelType('roboflow');
        console.log('Roboflow model loaded successfully.');
        
        // Load classification history
        const history = await ClassificationHistoryService.getClassificationHistory();
        setClassificationHistory(history);
        console.log('Loaded classification history:', history.length, 'entries');
      } catch (e) {
        setModelType(null);
        setPermissionError('Roboflow model failed to load.');
      } finally {
        setLoading(false);
      }
    };
    initializeApp();
  }, []);

  // Check if user is first time
  useEffect(() => {
    // In a real app, you'd check AsyncStorage or similar
    // For now, we'll assume first time
    setIsFirstTime(true);
  }, []);

  // Save batch results when batch summary is shown
  useEffect(() => {
    if (currentScreen === 'batchSummary' && batchResults) {
      handleSaveBatchResults();
    }
  }, [currentScreen, batchResults]);

  const handleStartGarlicScan = () => {
    setCurrentScreen('homepage');
  };

  const handleContinueInstructions = () => {
    setIsFirstTime(false);
    setCurrentScreen('frontScan');
    // Activate camera when continuing from instructions
    setTimeout(() => {
      setIsCameraActive(true);
    }, 100);
  };

  const handleCapturePhoto = async () => {
    try {
      if (!isCameraActive || !cameraRef.current || !device) {
        setPermissionError('Camera is not ready');
        return;
      }
      if (!modelRef.current) {
        setPermissionError('Model is not loaded');
        return;
      }
      
      const photo: PhotoFile = await cameraRef.current.takePhoto({});
      console.log('Photo taken:', photo);
      setCapturedPhoto(photo);
      // Stop camera after capturing to freeze the frame
      setIsCameraActive(false);
      // Show proceed screen after capture
      if (currentSide === 'front') {
        setCurrentScreen('frontProceed');
      } else {
        setCurrentScreen('backProceed');
      }
      setPermissionError(null);
    } catch (e) {
      setPermissionError('Capture error: ' + (e instanceof Error ? e.message : String(e)));
      console.error('Capture error:', e);
    }
  };

  const handleUsePhoto = async () => {
    if (!capturedPhoto || !modelRef.current) return;
    
    setIsProcessing(true);
    try {
      console.log('🤖 Starting Roboflow prediction for garlic detection...');
      
      // First, check if there are any garlic objects detected
      const hasGarlicDetected = await modelRef.current.detectGarlic(capturedPhoto.path);
      console.log('🔍 Garlic detection result:', hasGarlicDetected);
      
      if (!hasGarlicDetected) {
        // No garlic detected, show warning and allow retake
        Alert.alert(
          'No Garlic Detected',
          'No garlic was found in this image. Please make sure garlic is clearly visible and try again.',
          [
            {
              text: 'Retake Photo',
              onPress: () => {
                setIsProcessing(false);
                handleRetakePhoto();
              }
            }
          ],
          { cancelable: false }
        );
        return;
      }
      
      console.log('✅ Garlic detected, proceeding with classification...');
      // Run Roboflow model on photo for classification
      const prediction = await modelRef.current.predict(capturedPhoto.path);
      console.log('✅ Prediction result:', prediction);
      
      // Update group results
      setGroupResults(prev => {
        const newResults = [...prev];
        const groupIndex = currentGroup - 1;
        
        if (!newResults[groupIndex]) {
          newResults[groupIndex] = { front: null, back: null, processed: false };
        }
        
        newResults[groupIndex][currentSide] = prediction as GarlicQuality;
        
        return newResults;
      });
      
      // Move to next step
      if (currentSide === 'front') {
        setCurrentSide('back');
        setCapturedPhoto(null);
        setCurrentScreen('backScan');
        setIsCameraActive(false);
        setTimeout(() => {
          setIsCameraActive(true);
        }, 100);
      } else {
        // Both sides captured, process group
        setCurrentScreen('processing');
        processGroupResults();
      }
    } catch (e) {
      console.error('❌ Processing error:', e);
      Alert.alert(
        'Classification Error',
        'Failed to analyze the photo. Please try again.',
        [
          {
            text: 'Retake Photo',
            onPress: () => {
              setIsProcessing(false);
              handleRetakePhoto();
            }
          }
        ],
        { cancelable: false }
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRetakePhoto = () => {
    setCapturedPhoto(null);
    // Go back to the appropriate scan screen
    if (currentSide === 'front') {
      setCurrentScreen('frontScan');
    } else {
      setCurrentScreen('backScan');
    }
    // Restart camera for retaking
    setTimeout(() => {
      setIsCameraActive(true);
    }, 100);
  };

  const processGroupResults = () => {
    // Simulate processing time
    setTimeout(() => {
      setCurrentScreen('warning');
      calculateBatchResults();
    }, 2000);
  };

  const calculateBatchResults = () => {
    const results = groupResults.filter(group => group.front && group.back);
    if (results.length === 0) return;

    // Add a unique calculation ID to track duplicate calls
    const calculationId = Date.now() + Math.random();
    console.log(`🔍 Calculating batch results for groups: ${results.length} (ID: ${calculationId})`);

    let classACount = 0;
    let classBCount = 0;
    let classCCount = 0;
    let totalGarlic = 0; // Count individual garlic, not groups

    results.forEach((group, groupIndex) => {
      if (group.front && group.back) {
        console.log(`📊 Group ${groupIndex + 1}: Front=${group.front}, Back=${group.back}`);
        
        // Count each garlic individually (front and back are separate garlic)
        [group.front, group.back].forEach(garlicClass => {
          totalGarlic++;
          if (garlicClass === 'Class A') classACount++;
          else if (garlicClass === 'Class B') classBCount++;
          else if (garlicClass === 'Class C') classCCount++;
        });
      }
    });

    console.log('📈 Individual garlic counts:', {
      classA: classACount,
      classB: classBCount, 
      classC: classCCount,
      total: totalGarlic
    });

    const classAPercentage = Math.round((classACount / totalGarlic) * 100);
    const classBPercentage = Math.round((classBCount / totalGarlic) * 100);
    const classCPercentage = Math.round((classCCount / totalGarlic) * 100);
    
    console.log('🧮 Detailed calculation:', {
      classACount,
      classBCount,
      classCCount,
      totalGarlic,
      classARatio: classACount / totalGarlic,
      classBRatio: classBCount / totalGarlic,
      classCRatio: classCCount / totalGarlic,
      classAPercentage,
      classBPercentage,
      classCPercentage
    });

    console.log('📊 Percentages:', {
      classA: classAPercentage,
      classB: classBPercentage,
      classC: classCPercentage
    });

    // Determine overall class based on individual garlic counts
    let overallClass: GarlicQuality = 'Class B';
    if (classACount > classBCount && classACount > classCCount) {
      overallClass = 'Class A';
    } else if (classCCount > classACount && classCCount > classBCount) {
      overallClass = 'Class C';
    }

    console.log('🎯 Overall classification:', overallClass);

    const newBatchResults = {
      classA: classAPercentage,
      classB: classBPercentage,
      classC: classCPercentage,
      overallClass
    };

    console.log('💾 Setting batch results:', newBatchResults, `(ID: ${calculationId})`);
    
    // Check if the results are actually different from current state
    if (batchResults && 
        batchResults.classA === newBatchResults.classA &&
        batchResults.classB === newBatchResults.classB &&
        batchResults.classC === newBatchResults.classC &&
        batchResults.overallClass === newBatchResults.overallClass) {
      console.log('⚠️ Batch results unchanged, skipping state update');
      return;
    }
    
    setBatchResults(newBatchResults);
  };

  const handleScanNextGroup = () => {
    setCurrentGroup(prev => prev + 1);
    setCurrentSide('front');
    setCapturedPhoto(null);
    setCurrentScreen('frontScan');
    // Activate camera for next group
    setTimeout(() => {
      setIsCameraActive(true);
    }, 100);
  };

  const handleDoneScanningBatch = () => {
    setCurrentScreen('groupResult');
    // Batch results are already calculated in processGroupResults()
    // No need to recalculate here
  };

  const handleViewBatchSummary = () => {
    setCurrentScreen('batchSummary');
  };

  const handleStartNewBatch = () => {
    setCurrentGroup(1);
    setCurrentSide('front');
    setCapturedPhoto(null);
    setGroupResults([]);
    setBatchResults(null);
    setCurrentScreen('splash');
    // Reset camera state
    setIsCameraActive(false);
  };

  const handleStartStopCamera = useCallback(() => {
    console.log('Toggling camera, current state:', isCameraActive);
    setIsCameraActive((prev) => {
      console.log('Camera state changing from', prev, 'to', !prev);
      return !prev;
    });
  }, [isCameraActive]);

  const handleShowSnapTips = () => {
    setCurrentScreen('snapTips');
  };

  const handleCloseSnapTips = () => {
    // Return to the appropriate scan screen
    if (currentSide === 'front') {
      setCurrentScreen('frontScan');
    } else {
      setCurrentScreen('backScan');
    }
  };

  const handleTakePicture = () => {
    if (isFirstTime) {
      setCurrentScreen('instructions');
    } else {
      setCurrentScreen('frontScan');
      // Activate camera when starting scan
      setTimeout(() => {
        setIsCameraActive(true);
      }, 100);
    }
  };

  const handleCheckOffline = async () => {
    console.log('Checking network status...');
    try {
      const networkStatus = await NetworkService.checkConnection();
      setNetworkStatus(networkStatus);
      setCurrentScreen('offlineCheck');
      console.log('Network status:', networkStatus);
    } catch (error) {
      console.error('Error checking network status:', error);
      Alert.alert('Error', 'Failed to check network status');
    }
  };

  const handleAllClassifiedGarlic = () => {
    console.log('Opening classification history');
    setCurrentScreen('classificationHistory');
  };

  const handleBackToHomepage = () => {
    setCurrentScreen('homepage');
  };

  const handleSaveBatchResults = async () => {
    if (!batchResults) return;

    const historyEntry: ClassificationHistory = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      batchResults: batchResults,
      groupResults: groupResults,
      totalGroups: groupResults.filter(g => g.front && g.back).length
    };

    try {
      await ClassificationHistoryService.saveClassification(historyEntry);
      const updatedHistory = await ClassificationHistoryService.getClassificationHistory();
      setClassificationHistory(updatedHistory);
      console.log('Batch results saved to history');
    } catch (error) {
      console.error('Error saving classification:', error);
      Alert.alert('Error', 'Failed to save classification history');
    }
  };

  const handleDeleteClassification = async (id: string) => {
    // Show confirmation alert before deleting
    Alert.alert(
      'Delete Classification',
      'Are you sure you want to delete this classification? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await ClassificationHistoryService.deleteClassification(id);
              const updatedHistory = await ClassificationHistoryService.getClassificationHistory();
              setClassificationHistory(updatedHistory);
              console.log('Classification deleted from history');
              Alert.alert('Success', 'Classification deleted successfully');
            } catch (error) {
              console.error('Error deleting classification:', error);
              Alert.alert('Error', 'Failed to delete classification');
            }
          },
        },
      ],
      { cancelable: true }
    );
  };



  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#6200ee" />
        <Text style={{ marginTop: 16, color: '#fff' }}>Loading...</Text>
      </View>
    );
  }

  if (hasPermission === false) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: '#fff', fontSize: 18, marginBottom: 16 }}>{permissionError || 'No access to camera'}</Text>
        <TouchableOpacity style={styles.button} onPress={async () => {
          try {
            const cameraStatus = await Camera.requestCameraPermission();
            if (isPermissionGranted(cameraStatus)) {
              setHasPermission(true);
              setPermissionError(null);
            }
          } catch (e) {
            setPermissionError('Error requesting camera permission.');
          }
        }}>
          <MaterialCommunityIcons name="lock-reset" size={32} color="#fff" />
          <Text style={styles.buttonText}>Grant Permissions</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!device) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: '#fff', fontSize: 18, marginBottom: 16 }}>No camera device found.</Text>
        <TouchableOpacity style={styles.button} onPress={handleStartGarlicScan}>
          <MaterialCommunityIcons name="refresh" size={32} color="#fff" />
          <Text style={styles.buttonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Render different screens based on current state
  const renderSplashScreen = () => (
    <View style={styles.splashContainer}>
      <View style={styles.splashContent}>
        <Text style={styles.agrispiceTitle}>AGRISPICE</Text>
        <Text style={styles.agrispiceSubtitle}>Garlic Quality Classification</Text>
        
        {/* Garlic bulb with robotic hand image */}
        <View style={styles.garlicImageContainer}>
          <Image 
            source={require('./assets/splach-garlic.png')} 
            style={styles.garlicImage}
            resizeMode="contain"
          />
        </View>
        
        <TouchableOpacity style={styles.getStartedButton} onPress={handleStartGarlicScan}>
          <Text style={styles.getStartedText}>Let's Get Started</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderHomepageScreen = () => (
    <View style={styles.homepageContainer}>
      <View style={styles.homepageContent}>
        <Text style={styles.homepageTitle}>AGRISPICE</Text>
        
        {/* Garlic Classification Process */}
        <View style={styles.processSection}>
          <View style={styles.processRow}>
            <View style={styles.processStep}>
              <View style={styles.stepIcon}>
                <View>
                  <Image
                    source={require('./assets/homepage-pics/front.png')}
                    style={{ width: 50, height: 50 }}
                    resizeMode="stretch"
                  />
                </View>
              </View>
              <Text style={styles.stepText}>Take a picture of front side of the garlics</Text>
            </View>
            
            <MaterialCommunityIcons name="arrow-right" size={15} color="#999" style={styles.processArrow} />
            
            <View style={styles.processStep}>
              <View style={styles.stepIcon}>
                <View>
                  <Image
                    source={require('./assets/homepage-pics/back.png')}
                    style={{ width: 50, height: 50 }}
                    resizeMode="stretch"
                  />
                </View>
              </View>
              <Text style={styles.stepText}>In the same place take a picture of the back side</Text>
            </View>
            
            <MaterialCommunityIcons name="arrow-right" size={15} color="#999" style={styles.processArrow} />
            
            <View style={styles.processStep}>
              <View style={styles.stepIcon}>
                <View style={styles.checkIcon}>
                  <MaterialCommunityIcons name="check" size={20} color="#4CAF50" />
                </View>
              </View>
              <Text style={styles.stepText}>Get the garlic's classification result</Text>
            </View>
          </View>
        </View>
        
        <TouchableOpacity style={styles.takePictureButton} onPress={handleTakePicture}>
          <Text style={styles.takePictureText}>Take a picture</Text>
        </TouchableOpacity>
        
        {/* Additional Feature Buttons */}
        <TouchableOpacity style={styles.featureButton} onPress={handleCheckOffline}>
          <MaterialCommunityIcons name="wifi-off" size={20} color="#666" />
          <Text style={styles.featureButtonText}>Check Offline</Text>
          <MaterialCommunityIcons name="arrow-right" size={20} color="#999" />
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.featureButton} onPress={handleAllClassifiedGarlic}>
          <MaterialCommunityIcons name="file-document" size={20} color="#666" />
          <Text style={styles.featureButtonText}>All Classified Garlic</Text>
          <MaterialCommunityIcons name="arrow-right" size={20} color="#999" />
        </TouchableOpacity>
        
              
        
        {/* Decorative Garlic Illustration */}
        <View style={styles.decorativeGarlic}>
          <MaterialCommunityIcons name="clipboard-text-search-outline" size={80} color="#ddd" />
        </View>
      </View>
    </View>
  );

  const renderInstructionsScreen = () => (
    <View style={styles.cameraInstructionsContainer}>
      <View style={styles.cameraInstructionsContent}>
        <Text style={styles.cameraInstructionsText}>
          Place garlic pieces apart from each other before scanning
        </Text>
        <TouchableOpacity style={styles.tapToExitButton} onPress={handleContinueInstructions}>
          <Text style={styles.tapToExitText}>Tap anywhere to exit</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderScanScreen = (side: ScanSide) => {
    console.log('Rendering scan screen:', { side, isCameraActive, capturedPhoto: !!capturedPhoto, device: !!device });
  return (
    <View style={styles.container}>
      {device && isCameraActive && !capturedPhoto && (
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isCameraActive}
          photo={true}
        />
      )}
      
      {capturedPhoto && (
        <Image
          source={{ uri: `file://${capturedPhoto.path}` }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}
      
      {!isCameraActive && !capturedPhoto && (
        <View style={styles.cameraPlaceholder}>
          <MaterialCommunityIcons name="camera-off" size={80} color="#666" />
          <Text style={styles.cameraPlaceholderText}>Camera Off</Text>
          <TouchableOpacity style={styles.startCameraButton} onPress={handleStartStopCamera}>
            <MaterialCommunityIcons name="camera" size={24} color="#fff" />
            <Text style={styles.startCameraText}>Start Camera</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Focus area brackets */}
      {!capturedPhoto && (
        <View style={styles.focusArea}>
          <View style={styles.focusBracket} />
          <Text style={styles.focusText}>Place all garlic in focus</Text>
        </View>
      )}

      {/* Side-specific instruction overlay */}
      {!capturedPhoto && (
        <View style={styles.instructionOverlay}>
          <Text style={styles.instructionText}>
            {side === 'front' 
              ? 'Capture front side of garlic group' 
              : 'Now flip the garlic and capture the back side'
            }
        </Text>
        </View>
      )}

      {/* Bottom buttons */}
      <View style={styles.scanBottomButtons}>
        {!capturedPhoto ? (
          <View style={styles.scanButtonRow}>
            <TouchableOpacity style={styles.captureButton} onPress={handleCapturePhoto}>
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.infoButton} onPress={handleShowSnapTips}>
              <MaterialCommunityIcons name="help" size={24} color="#333" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.photoReviewButtons}>
            <TouchableOpacity style={styles.retakeButton} onPress={handleRetakePhoto}>
              <MaterialCommunityIcons name="refresh" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.usePhotoButton} onPress={handleUsePhoto}>
              <MaterialCommunityIcons name="check" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {permissionError && (
        <Text style={styles.errorText}>{permissionError}</Text>
      )}
    </View>
    );
  };

  const renderProceedScreen = (side: ScanSide) => (
    <View style={styles.container}>
      {capturedPhoto && (
        <Image
          source={{ uri: `file://${capturedPhoto.path}` }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}
      
      {/* Proceed overlay */}
      <View style={styles.proceedOverlay}>
        {isProcessing ? (
          <View style={styles.processingOverlay}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.processingTitle}>Analyzing Garlic...</Text>
            <Text style={styles.processingSubtitle}>Running AI classification</Text>
          </View>
        ) : (
          <>
            <Text style={styles.proceedTitle}>Proceed?</Text>
            <View style={styles.proceedButtons}>
              <TouchableOpacity style={styles.retakeButton} onPress={handleRetakePhoto}>
                <MaterialCommunityIcons name="refresh" size={24} color="#fff" />
          </TouchableOpacity>
              <TouchableOpacity style={styles.usePhotoButton} onPress={handleUsePhoto}>
                <MaterialCommunityIcons name="check" size={24} color="#fff" />
            </TouchableOpacity>
            </View>
          </>
        )}
      </View>
    </View>
  );

  const renderProcessingScreen = () => (
    <View style={styles.centered}>
      <ActivityIndicator size="large" color="#6200ee" />
      <Text style={styles.screenTitle}>Processing group scan...</Text>
      <Text style={styles.processingText}>Analyzing garlic quality...</Text>
    </View>
  );

  const renderWarningScreen = () => (
    <View style={styles.warningContainer}>
      <View style={styles.warningContent}>
        <Text style={styles.warningText}>
          You may scan another garlic group from the same sack if you want a more one final result. This step is optional, if you're finished, just choose Done Scanning Batch to see the final summary.
        </Text>
        <TouchableOpacity style={styles.tapToExitButton} onPress={handleDoneScanningBatch}>
          <Text style={styles.tapToExitText}>Tap anywhere to exit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.scanNextGroupButton} onPress={handleScanNextGroup}>
          <Text style={styles.scanNextGroupText}>Scan Next Group</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Helper function to get class badge style
  const getClassBadgeStyle = (garlicClass: GarlicQuality | null) => {
    if (!garlicClass) return { backgroundColor: '#ccc' };
    
    switch (garlicClass) {
      case 'Class A':
        return { backgroundColor: '#20B2AA' };
      case 'Class B':
        return { backgroundColor: '#FFA500' };
      case 'Class C':
        return { backgroundColor: '#FF6B6B' };
      default:
        return { backgroundColor: '#ccc' };
    }
  };

  const renderGroupResultScreen = () => {
    // Get the current group result
    const currentGroupResult = groupResults[currentGroup - 1];
    
    // Calculate group-specific results
    const calculateGroupResult = () => {
      if (!currentGroupResult || !currentGroupResult.front || !currentGroupResult.back) {
        return null;
      }
      
      let classACount = 0;
      let classBCount = 0;
      let classCCount = 0;
      let totalGarlic = 0;
      
      // Count each garlic in this group
      [currentGroupResult.front, currentGroupResult.back].forEach(garlicClass => {
        totalGarlic++;
        if (garlicClass === 'Class A') classACount++;
        else if (garlicClass === 'Class B') classBCount++;
        else if (garlicClass === 'Class C') classCCount++;
      });
      
      const classAPercentage = Math.round((classACount / totalGarlic) * 100);
      const classBPercentage = Math.round((classBCount / totalGarlic) * 100);
      const classCPercentage = Math.round((classCCount / totalGarlic) * 100);
      
      // Determine overall class for this group
      let overallClass: GarlicQuality = 'Class B';
      if (classACount > classBCount && classACount > classCCount) {
        overallClass = 'Class A';
      } else if (classCCount > classACount && classCCount > classBCount) {
        overallClass = 'Class C';
      }
      
      return {
        classA: classAPercentage,
        classB: classBPercentage,
        classC: classCPercentage,
        overallClass
      };
    };
    
    const groupResult = calculateGroupResult();
    
    return (
      <View style={styles.resultContainer}>
        <Text style={styles.resultTitle}>Group Result</Text>
        <Text style={styles.resultSubtitle}>Analysis complete for this group</Text>
        
        {groupResult && (
          <View style={styles.chartContainer}>
            <View style={styles.barChart}>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>A</Text>
                <View style={styles.barBackground}>
                  <View style={[styles.barFill, { width: `${groupResult.classA}%`, backgroundColor: '#20B2AA' }]} />
                </View>
                <Text style={styles.barPercentage}>{groupResult.classA}%</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>B</Text>
                <View style={styles.barBackground}>
                  <View style={[styles.barFill, { width: `${groupResult.classB}%`, backgroundColor: '#FFA500' }]} />
                </View>
                <Text style={styles.barPercentage}>{groupResult.classB}%</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>C</Text>
                <View style={styles.barBackground}>
                  <View style={[styles.barFill, { width: `${groupResult.classC}%`, backgroundColor: '#FF8C00' }]} />
                </View>
                <Text style={styles.barPercentage}>{groupResult.classC}%</Text>
              </View>
            </View>
            
            <View style={styles.classificationBox}>
              <Text style={styles.classificationLabel}>Group Classification:</Text>
              <Text style={styles.classificationValue}>{groupResult.overallClass}</Text>
            </View>
          </View>
        )}
        
        <View style={styles.groupResultButtons}>
          <TouchableOpacity style={styles.doneScanningButton} onPress={handleViewBatchSummary}>
            <Text style={styles.doneScanningText}>Done Scanning Batch</Text>
        </TouchableOpacity>
          <TouchableOpacity style={styles.scanNextGroupButton} onPress={handleScanNextGroup}>
            <MaterialCommunityIcons name="help" size={16} color="#fff" />
            <Text style={styles.scanNextGroupText}>Scan Next Group</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderBatchSummaryScreen = () => {
    console.log('📊 Rendering batch summary with results:', batchResults);
    
    return (
      <View style={styles.resultContainer}>
        <Text style={styles.resultTitle}>Batch Summary</Text>
        <Text style={styles.resultSubtitle}>Final results for this sack of garlic</Text>
        
        {batchResults && (
          <View style={styles.chartContainer}>
            <View style={styles.barChart}>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>A</Text>
                <View style={styles.barBackground}>
                  <View style={[styles.barFill, { width: `${batchResults.classA}%`, backgroundColor: '#20B2AA' }]} />
                </View>
                <Text style={styles.barPercentage}>{batchResults.classA}%</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>B</Text>
                <View style={styles.barBackground}>
                  <View style={[styles.barFill, { width: `${batchResults.classB}%`, backgroundColor: '#FFA500' }]} />
                </View>
                <Text style={styles.barPercentage}>{batchResults.classB}%</Text>
              </View>
              <View style={styles.barRow}>
                <Text style={styles.barLabel}>C</Text>
                <View style={styles.barBackground}>
                  <View style={[styles.barFill, { width: `${batchResults.classC}%`, backgroundColor: '#FF8C00' }]} />
                </View>
                <Text style={styles.barPercentage}>{batchResults.classC}%</Text>
              </View>
            </View>
            
            <View style={styles.overallClassificationBox}>
              <Text style={styles.overallClassificationLabel}>Overall Classification:</Text>
              <Text style={styles.overallClassificationValue}>{batchResults.overallClass}</Text>
            </View>
          </View>
        )}
        
        <TouchableOpacity style={styles.startNewBatchButton} onPress={handleStartNewBatch}>
          <Text style={styles.startNewBatchText}>Start New Batch</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderSnapTipsScreen = () => (
    <View style={styles.snapTipsContainer}>
      <View style={styles.snapTipsContent}>
        <Text style={styles.snapTipsTitle}>Snap Tips</Text>
        <Text style={styles.snapTipsSubtitle}>Get the best results with these examples</Text>
        
        {/* Good Example */}
        <View style={styles.exampleContainer}>
          <View style={styles.goodExample}>
            <View style={styles.exampleImage}>
              <Image
                source={require('./assets/snap-pics/correct.png')}
                style={{ width: 100, height: 110, borderRadius: 8 }}
                resizeMode="stretch"
              />
            </View>
            <View style={styles.checkmark}>
              <MaterialCommunityIcons name="check" size={20} color="#4CAF50" />
            </View>
          </View>
        </View>
        
        {/* Bad Examples */}
        <View style={styles.badExamplesContainer}>
          <View style={styles.badExample}>
            <View style={styles.badExampleImage}>
              <Image
                  source={require('./assets/snap-pics/blur.png')}
                  style={{ width: 65, height: 65, borderRadius: 8 }}
                  resizeMode="cover"
                />
            </View>
            <View style={styles.xMark}>
              <MaterialCommunityIcons name="close" size={16} color="#f44336" />
            </View>
            <Text style={styles.badExampleText}>Too Blurry</Text>
          </View>
          
          <View style={styles.badExample}>
            <View style={styles.badExampleImage}>
              <Image
                    source={require('./assets/snap-pics/close.png')}
                    style={{ width: 65, height: 65, borderRadius: 8 }}
                    resizeMode="cover"
                  />
            </View>
            <View style={styles.xMark}>
              <MaterialCommunityIcons name="close" size={16} color="#f44336" />
            </View>
            <Text style={styles.badExampleText}>Too Close</Text>
          </View>
          
          <View style={styles.badExample}>
            <View style={styles.badExampleImage}>
              <Image
                    source={require('./assets/snap-pics/far.png')}
                    style={{ width: 35, height: 35, borderRadius: 8 }}
                    resizeMode="stretch"
                  />
            </View>
            <View style={styles.xMark}>
              <MaterialCommunityIcons name="close" size={16} color="#f44336" />
            </View>
            <Text style={styles.badExampleText}>Too Far</Text>
          </View>
        </View>
        
        <TouchableOpacity style={styles.continueButton} onPress={handleCloseSnapTips}>
          <Text style={styles.continueButtonText}>Got it!</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderOfflineCheckScreen = () => (
    <View style={styles.offlineCheckContainer}>
      <View style={styles.offlineCheckHeader}>
        <TouchableOpacity style={styles.backButton} onPress={handleBackToHomepage}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.offlineCheckTitle}>Network Status</Text>
      </View>
      
      <View style={styles.offlineCheckContent}>
        <View style={styles.networkStatusCard}>
        <MaterialCommunityIcons
            name={networkStatus.isConnected ? "wifi" : "wifi-off"} 
            size={48} 
            color={networkStatus.isConnected ? "#4CAF50" : "#F44336"} 
          />
          <Text style={styles.networkStatusText}>
            {networkStatus.isConnected ? "Online" : "Offline"}
          </Text>
          <Text style={styles.networkDetailsText}>
            Connection Type: {networkStatus.type || "Unknown"}
          </Text>
          <Text style={styles.networkDetailsText}>
            Internet Reachable: {networkStatus.isInternetReachable ? "Yes" : "No"}
          </Text>
        </View>
        
        <TouchableOpacity style={styles.refreshButton} onPress={handleCheckOffline}>
          <MaterialCommunityIcons name="refresh" size={20} color="#fff" />
          <Text style={styles.refreshButtonText}>Refresh Status</Text>
      </TouchableOpacity>
      </View>
    </View>
  );

  const renderClassificationHistoryScreen = () => (
    <View style={styles.historyContainer}>
      <View style={styles.historyHeader}>
        <TouchableOpacity style={styles.backButton} onPress={handleBackToHomepage}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.historyTitle}>Classification History</Text>
        <Text style={styles.historySubtitle}>{classificationHistory.length} batches classified</Text>
      </View>
      
      <ScrollView 
        style={styles.historyContent}
        contentContainerStyle={styles.historyScrollContent}
        showsVerticalScrollIndicator={true}
        bounces={true}
      >
        {classificationHistory.length === 0 ? (
          <View style={styles.emptyHistory}>
            <MaterialCommunityIcons name="history" size={48} color="#ccc" />
            <Text style={styles.emptyHistoryText}>No classification history yet</Text>
            <Text style={styles.emptyHistorySubtext}>Start classifying garlic to see your history here</Text>
          </View>
        ) : (
          <View style={styles.historyList}>
            {classificationHistory.map((entry, index) => (
              <View key={entry.id} style={styles.historyItem}>
                <View style={styles.historyItemHeader}>
                  <Text style={styles.historyItemTitle}>Batch #{index + 1}</Text>
                  <Text style={styles.historyItemDate}>
                    {new Date(entry.timestamp).toLocaleDateString()}
                  </Text>
                </View>
                
                <View style={styles.historyItemStats}>
                  <View style={styles.historyStatItem}>
                    <Text style={styles.historyStatLabel}>Class A</Text>
                    <Text style={styles.historyStatValue}>{entry.batchResults.classA}%</Text>
                  </View>
                  <View style={styles.historyStatItem}>
                    <Text style={styles.historyStatLabel}>Class B</Text>
                    <Text style={styles.historyStatValue}>{entry.batchResults.classB}%</Text>
                  </View>
                  <View style={styles.historyStatItem}>
                    <Text style={styles.historyStatLabel}>Class C</Text>
                    <Text style={styles.historyStatValue}>{entry.batchResults.classC}%</Text>
                  </View>
                </View>
                
                <View style={styles.historyItemFooter}>
                  <View style={styles.historyItemInfo}>
                    <Text style={styles.historyItemOverall}>
                      Overall: {entry.batchResults.overallClass}
                    </Text>
                    <Text style={styles.historyItemGroups}>
                      {entry.totalGroups} groups
                    </Text>
                  </View>
        <TouchableOpacity
                    style={styles.deleteButton} 
                    onPress={() => handleDeleteClassification(entry.id)}
        >
                    <MaterialCommunityIcons name="delete" size={20} color="#F44336" />
        </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );

  return (
    <View style={styles.container}>
      {currentScreen === 'splash' && renderSplashScreen()}
      {currentScreen === 'homepage' && renderHomepageScreen()}
      {currentScreen === 'instructions' && renderInstructionsScreen()}
      {currentScreen === 'frontScan' && renderScanScreen('front')}
      {currentScreen === 'frontProceed' && renderProceedScreen('front')}
      {currentScreen === 'backScan' && renderScanScreen('back')}
      {currentScreen === 'backProceed' && renderProceedScreen('back')}
      {currentScreen === 'processing' && renderProcessingScreen()}
      {currentScreen === 'warning' && renderWarningScreen()}
      {currentScreen === 'groupResult' && renderGroupResultScreen()}
        {currentScreen === 'batchSummary' && renderBatchSummaryScreen()}
        {currentScreen === 'snapTips' && renderSnapTipsScreen()}
        {currentScreen === 'offlineCheck' && renderOfflineCheckScreen()}
        {currentScreen === 'classificationHistory' && renderClassificationHistoryScreen()}
      <StatusBar style="light" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#222',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#222',
    paddingHorizontal: 20,
  },
  // Splash Screen Styles
  splashContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  splashContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  agrispiceTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#20B2AA',
    marginBottom: 8,
    textShadowColor: 'rgba(0,0,0,0.1)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  agrispiceSubtitle: {
    fontSize: 16,
    color: '#333',
    marginBottom: 40,
    textAlign: 'center',
  },
  garlicImageContainer: {
    marginBottom: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  garlicImage: {
    width: 200,
    height: 200,
  },
  getStartedButton: {
    backgroundColor: '#20B2AA',
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  getStartedText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  // Homepage Styles
  homepageContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  homepageLabel: {
    position: 'absolute',
    top: 20,
    left: 20,
    color: '#999',
    fontSize: 14,
    zIndex: 1,
  },
  homepageContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  homepageTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#20B2AA',
    marginBottom: 30,
    textAlign: 'center',
  },
  processSection: {
    backgroundColor: '#f0f8f0',
    borderRadius: 12,
    padding: 20,
    marginBottom: 30,
    width: '100%',
  },
  processRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  processStep: {
    alignItems: 'center',
    flex: 1,
  },
  stepIcon: {
    marginBottom: 8,
  },
  cameraFrame: {
    width: 50,
    height: 50,
    borderWidth: 2,
    borderColor: '#20B2AA',
    borderStyle: 'dashed',
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f9f9f9',
  },
  checkIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#e8f5e8',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#4CAF50',
    borderStyle: 'dashed',
  },
  stepText: {
    fontSize: 12,
    color: '#333',
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 8,
  },
  processArrow: {
    marginHorizontal: 8,
  },
  takePictureButton: {
    backgroundColor: '#20B2AA',
    paddingHorizontal: 40,
    paddingVertical: 16,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
  },
  takePictureText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  featureButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f8f0',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 8,
    width: '100%',
    marginBottom: 10,
  },
  featureButtonText: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    marginLeft: 12,
  },
  decorativeGarlic: {
    marginTop: 20,
    alignItems: 'center',
  },
  // Camera Instructions Styles
  cameraInstructionsContainer: {
    flex: 1,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cameraInstructionsContent: {
    alignItems: 'center',
  },
  cameraInstructionsText: {
    color: '#fff',
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 20,
  },
  tapToExitButton: {
    padding: 10,
  },
  tapToExitText: {
    color: '#ff6b6b',
    fontSize: 16,
  },
  // Focus Area Styles
  focusArea: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -100 }, { translateY: -100 }],
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusBracket: {
    width: 200,
    height: 200,
    borderWidth: 2,
    borderColor: '#fff',
    borderStyle: 'dashed',
  },
  focusText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
  },
  instructionOverlay: {
    position: 'absolute',
    top: 100,
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  instructionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  // Scan Button Styles
  scanBottomButtons: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  scanButtonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: 40,
  },
  captureButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#20B2AA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButtonInner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  infoButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#20B2AA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoReviewButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: 40,
  },
  retakeButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#ff6b6b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  usePhotoButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Warning Screen Styles
  warningContainer: {
    flex: 1,
    backgroundColor: '#4A148C',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  warningContent: {
    alignItems: 'center',
  },
  warningText: {
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 20,
  },
  scanNextGroupButton: {
    backgroundColor: '#9C27B0',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    marginTop: 20,
  },
  scanNextGroupText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Result Screen Styles
  resultContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    paddingHorizontal: 20,
    paddingVertical: 40,
  },
  resultTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 8,
  },
  resultSubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
  },
  chartContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  barChart: {
    marginBottom: 20,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  barLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    width: 30,
  },
  barBackground: {
    flex: 1,
    height: 20,
    backgroundColor: '#e0e0e0',
    borderRadius: 10,
    marginHorizontal: 15,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 10,
  },
  barPercentage: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    width: 40,
    textAlign: 'right',
  },
  classificationBox: {
    backgroundColor: '#f0f0f0',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  classificationLabel: {
    fontSize: 16,
    color: '#666',
    marginBottom: 5,
  },
  classificationValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  overallClassificationBox: {
    backgroundColor: '#20B2AA',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  overallClassificationLabel: {
    fontSize: 16,
    color: '#fff',
    marginBottom: 5,
  },
  overallClassificationValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  groupResultButtons: {
    alignItems: 'center',
  },
  doneScanningButton: {
    backgroundColor: '#20B2AA',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    marginBottom: 15,
    width: '100%',
    alignItems: 'center',
  },
  doneScanningText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  startNewBatchButton: {
    backgroundColor: '#20B2AA',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  startNewBatchText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Legacy styles for compatibility
  cameraPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#333',
  },
  cameraPlaceholderText: {
    color: '#666',
    fontSize: 18,
    marginTop: 16,
  },
  startCameraButton: {
    backgroundColor: '#20B2AA',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    marginTop: 20,
  },
  startCameraText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  // Missing styles for compatibility
  button: {
    backgroundColor: '#6200ee',
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    elevation: 2,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    marginLeft: 12,
    fontWeight: 'bold',
  },
  screenTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  processingText: {
    color: '#ccc',
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  // Proceed Screen Styles
  proceedOverlay: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  proceedTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  proceedButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
  },
  // Snap Tips Screen Styles
  snapTipsContainer: {
    flex: 1,
    backgroundColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  snapTipsContent: {
    backgroundColor: '#444',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    width: '100%',
    maxWidth: 400,
  },
  snapTipsTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  snapTipsSubtitle: {
    color: '#ccc',
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
  },
  tipsScrollView: {
    flex: 1,
    marginBottom: 20,
  },
  tipsList: {
    paddingBottom: 20,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#555',
    borderRadius: 12,
    padding: 15,
    marginBottom: 15,
  },
  tipImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    marginRight: 15,
    backgroundColor: '#666',
    borderWidth: 1,
    borderColor: '#999',
  },
  tipContent: {
    flex: 1,
  },
  tipTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  tipDescription: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 20,
  },
  exampleContainer: {
    marginBottom: 30,
  },
  goodExample: {
    position: 'relative',
    alignItems: 'center',
  },
  exampleImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  checkmark: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badExamplesContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: 30,
  },
  badExample: {
    alignItems: 'center',
    flex: 1,
  },
  badExampleImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#666',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  xMark: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badExampleText: {
    color: '#fff',
    fontSize: 12,
    textAlign: 'center',
  },
  continueButton: {
    backgroundColor: '#20B2AA',
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  continueButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  
  // Offline Check Screen Styles
  offlineCheckContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  offlineCheckHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    marginRight: 16,
    padding: 8,
  },
  offlineCheckTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  offlineCheckContent: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  networkStatusCard: {
    backgroundColor: '#fff',
    padding: 30,
    borderRadius: 16,
    alignItems: 'center',
    marginBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    minWidth: 280,
  },
  networkStatusText: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  networkDetailsText: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  refreshButton: {
    backgroundColor: '#20B2AA',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  refreshButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  
  // Classification History Screen Styles
  historyContainer: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  historyHeader: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  historyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  historySubtitle: {
    fontSize: 16,
    color: '#666',
    marginTop: 4,
  },
  historyContent: {
    flex: 1,
  },
  historyScrollContent: {
    padding: 20,
    paddingBottom: 40, // Extra padding at bottom for better scrolling
  },
  emptyHistory: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    minHeight: 300, // Ensure minimum height for empty state
  },
  emptyHistoryText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
  },
  emptyHistorySubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  historyList: {
    flex: 1,
  },
  historyItem: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyItemTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  historyItemDate: {
    fontSize: 14,
    color: '#666',
  },
  historyItemStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  historyStatItem: {
    alignItems: 'center',
  },
  historyStatLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  historyStatValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  historyItemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  historyItemInfo: {
    flex: 1,
  },
  historyItemOverall: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#20B2AA',
  },
  historyItemGroups: {
    fontSize: 14,
    color: '#666',
  },
  deleteButton: {
    padding: 8,
    borderRadius: 6,
    backgroundColor: '#ffebee',
    marginLeft: 12,
  },
  
  // Processing Overlay Styles
  processingOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  processingTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    textAlign: 'center',
  },
  processingSubtitle: {
    fontSize: 14,
    color: '#fff',
    marginTop: 8,
    textAlign: 'center',
    opacity: 0.8,
  },
});