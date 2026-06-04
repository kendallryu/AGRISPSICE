import { GarlicQuality } from './MockTFLiteModel';
import { ROBOFLOW_CONFIG, CLASS_MAPPING } from '../config/roboflow';

export interface RoboflowPrediction {
  class: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoboflowResponse {
  predictions: RoboflowPrediction[];
  image: {
    width: number;
    height: number;
  };
}

export class RoboflowModel {
  private apiKey: string;
  private projectId: string;
  private modelVersion: string;
  private baseUrl: string;
  private confidenceThreshold: number;

  constructor() {
    this.apiKey = ROBOFLOW_CONFIG.API_KEY;
    this.projectId = ROBOFLOW_CONFIG.PROJECT_ID;
    this.modelVersion = ROBOFLOW_CONFIG.MODEL_VERSION;
    this.confidenceThreshold = ROBOFLOW_CONFIG.CONFIDENCE_THRESHOLD;
    this.baseUrl = `https://detect.roboflow.com/${this.projectId}/${this.modelVersion}`;
  }

  async load(): Promise<void> {
    // Roboflow doesn't require model loading like TensorFlow Lite
    // The model is hosted on Roboflow's servers
    console.log('Roboflow model ready for inference');
  }

  async detectGarlic(imagePath: string): Promise<boolean> {
    try {
      console.log('🔍 Running garlic detection on:', imagePath);
      
      // Convert image to base64 for Roboflow API
      const base64Image = await this.convertImageToBase64(imagePath);
      
      // Make API call to Roboflow
      const response = await fetch(`${this.baseUrl}?api_key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
        },
        body: base64Image,
      });

      if (!response.ok) {
        throw new Error(`Roboflow API error: ${response.status} ${response.statusText}`);
      }

      const result: RoboflowResponse = await response.json();
      console.log('🔍 Garlic detection response:', result.predictions?.length || 0, 'objects detected');
      
      // Check if any garlic objects are detected
      const hasGarlic = result.predictions && result.predictions.length > 0;
      console.log('🧄 Garlic detected:', hasGarlic);
      
      return hasGarlic;
    } catch (error) {
      console.error('Garlic detection error:', error);
      // If detection fails, return true to allow classification to proceed
      return true;
    }
  }

  async predict(imagePath: string): Promise<GarlicQuality> {
    try {
      console.log('Running Roboflow prediction on:', imagePath);
      
      // Convert image to base64 for Roboflow API
      const base64Image = await this.convertImageToBase64(imagePath);
      
      // Make API call to Roboflow
      const response = await fetch(`${this.baseUrl}?api_key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
        },
        body: base64Image,
      });

      if (!response.ok) {
        throw new Error(`Roboflow API error: ${response.status} ${response.statusText}`);
      }

      const result: RoboflowResponse = await response.json();
      console.log('🔍 Roboflow response:', JSON.stringify(result, null, 2));
      console.log('📊 Number of predictions:', result.predictions?.length || 0);
      console.log('🎯 Confidence threshold:', this.confidenceThreshold);

      // Process predictions and determine garlic classification
      const classification = this.processPredictions(result.predictions);
      console.log('✅ Final classification:', classification);
      
      return classification;
    } catch (error) {
      console.error('Roboflow prediction error:', error);
      throw new Error(`Roboflow prediction failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async convertImageToBase64(imagePath: string): Promise<string> {
    try {
      // For React Native, we need to read the file and convert to base64
      const RNFS = require('react-native-fs');
      const base64 = await RNFS.readFile(imagePath, 'base64');
      return base64; // Return just the base64 string, not data URL
    } catch (error) {
      console.error('Error converting image to base64:', error);
      throw new Error('Failed to convert image to base64');
    }
  }

  private processPredictions(predictions: RoboflowPrediction[]): GarlicQuality {
    console.log('🔍 Processing predictions:', predictions.length, 'total');
    
    if (predictions.length === 0) {
      console.log('❌ No predictions found, defaulting to Class B');
      return 'Class B';
    }

    // Log all predictions with their confidence
    predictions.forEach((pred, index) => {
      console.log(`📊 Prediction ${index + 1}:`, {
        class: pred.class,
        confidence: pred.confidence,
        aboveThreshold: pred.confidence > this.confidenceThreshold
      });
    });

    // Filter predictions by confidence threshold
    const confidentPredictions = predictions.filter(p => p.confidence > this.confidenceThreshold);
    console.log(`🎯 Confident predictions (above ${this.confidenceThreshold}):`, confidentPredictions.length);
    
    if (confidentPredictions.length === 0) {
      console.log('❌ No confident predictions, defaulting to Class B');
      return 'Class B';
    }

    // Group predictions by class
    const classCounts: { [key: string]: number } = {};
    const classConfidences: { [key: string]: number[] } = {};

    confidentPredictions.forEach(prediction => {
      const className = prediction.class.toLowerCase();
      classCounts[className] = (classCounts[className] || 0) + 1;
      if (!classConfidences[className]) {
        classConfidences[className] = [];
      }
      classConfidences[className].push(prediction.confidence);
    });

    console.log('Class counts:', classCounts);
    console.log('Class confidences:', classConfidences);

    // Determine the dominant class
    let dominantClass = 'medium';
    let maxCount = 0;
    let maxConfidence = 0;

    Object.keys(classCounts).forEach(className => {
      const count = classCounts[className];
      const avgConfidence = classConfidences[className].reduce((a, b) => a + b, 0) / classConfidences[className].length;
      
      // Prioritize by count, then by confidence
      if (count > maxCount || (count === maxCount && avgConfidence > maxConfidence)) {
        maxCount = count;
        maxConfidence = avgConfidence;
        dominantClass = className;
      }
    });

    // Map Roboflow classes to GarlicQuality using configuration
    const mappedClass = CLASS_MAPPING[dominantClass] || 'Class B';
    console.log(`🗺️ Class mapping: "${dominantClass}" -> "${mappedClass}"`);
    console.log(`📋 Available mappings:`, Object.keys(CLASS_MAPPING));
    
    if (!CLASS_MAPPING[dominantClass]) {
      console.log(`⚠️ No mapping found for "${dominantClass}", using fallback "Class B"`);
    }
    
    return mappedClass as GarlicQuality;
  }

  // Get model info for debugging
  getModelInfo() {
    return {
      provider: 'Roboflow',
      projectId: this.projectId,
      modelVersion: this.modelVersion,
      baseUrl: this.baseUrl,
    };
  }
}
