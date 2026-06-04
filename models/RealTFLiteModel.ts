import { Platform } from 'react-native';
import { GarlicSize } from './MockTFLiteModel';
import { MockTFLiteModel } from './MockTFLiteModel';
// @ts-ignore
import { loadTensorflowModel } from 'react-native-fast-tflite';

const MODEL_PATH = Platform.select({
  ios: require('../assets/garlic_size_quality_int8.tflite'),
  android: require('../assets/garlic_size_quality_int8.tflite'),
});

const LABELS: GarlicSize[] = ['Small', 'Medium', 'Large'];

export class RealTFLiteModel {
  private model: any = null;
  private fallback: MockTFLiteModel | null = null;

  // Loads the TFLite model from assets
  async load() {
    try {
      this.model = await loadTensorflowModel(MODEL_PATH!);
      console.log('Loaded model using loadTensorflowModel');
      
      // Log model info to understand input/output shape
      console.log('Model inputs:', this.model.inputs);
      console.log('Model outputs:', this.model.outputs);
    } catch (e) {
      console.error('TFLiteFast model load error:', e);
      this.fallback = new MockTFLiteModel();
      await this.fallback.load();
      console.log('Using fallback mock model for predictions.');
    }
  }

  // Helper method to convert image to tensor
  private async preprocessImage(imagePath: string): Promise<Float32Array | Uint8Array> {
    // Since react-native-fast-tflite requires preprocessed tensor data,
    // you need to implement image preprocessing here.
    // This typically involves:
    // 1. Loading the image from file path
    // 2. Resizing to model's expected input size
    // 3. Converting to the correct format (RGB, normalized values, etc.)
    // 4. Converting to Float32Array or Uint8Array
    
    // For now, we'll create a mock tensor with the expected shape
    // You need to replace this with actual image preprocessing
    
    // Assuming your model expects 224x224x3 RGB image (common for classification)
    const width = 224;
    const height = 224;
    const channels = 3;
    const tensorSize = width * height * channels;
    
    // Create a mock tensor filled with random values
    // In a real implementation, you would:
    // 1. Use react-native-image-processing libraries
    // 2. Or use react-native-vision-camera's resize plugin
    // 3. Or implement native image processing
    
    console.log('Creating mock tensor for image:', imagePath);
    const tensor = new Float32Array(tensorSize);
    
    // Fill with random values between 0 and 1 (normalized RGB values)
    for (let i = 0; i < tensorSize; i++) {
      tensor[i] = Math.random();
    }
    
    return tensor;
  }

  // Runs prediction on an input image/frame
  async predict(imageInput: any): Promise<GarlicSize> {
    if (this.fallback) {
      // If using fallback mock model, delegate to it
      return this.fallback.predict(imageInput);
    }

    if (!this.model) {
      console.error('Model not loaded');
      return 'Medium';
    }

    try {
      let imagePath: string;
      
      // Extract the image path from different input types
      if (typeof imageInput === 'string') {
        imagePath = imageInput;
      } else if (imageInput && typeof imageInput === 'object' && imageInput.path) {
        imagePath = imageInput.path;
      } else {
        throw new Error('Invalid image input format');
      }

      console.log('Processing image at path:', imagePath);
      
      // Preprocess the image to tensor format
      const tensorData = await this.preprocessImage(imagePath);
      
      console.log('Running model with tensor data, size:', tensorData.length);
      
      // Run the model with preprocessed tensor data
      const outputs = this.model.runSync([tensorData]);
      
      console.log('Model outputs:', outputs);
      
      // Handle the output - typically the first output contains the predictions
      let probabilities = outputs[0];
      
      // Ensure probabilities is an array
      if (!Array.isArray(probabilities)) {
        // Convert to array if it's a typed array
        probabilities = Array.from(probabilities);
      }

      // Find the index with highest probability
      const maxIdx = probabilities.reduce((maxIdx: number, val: number, idx: number) =>
        val > probabilities[maxIdx] ? idx : maxIdx, 0);
      
      const prediction = LABELS[maxIdx] || 'Medium';
      console.log('Model prediction:', prediction, 'probabilities:', probabilities);
      
      return prediction;
      
    } catch (error) {
      console.error('Model prediction error:', error);
      console.error('Error details:', error.message);
      
      // Return default if prediction fails
      return 'Medium';
    }
  }

  // Get model input shape for debugging
  getInputShape() {
    if (this.model && this.model.inputs && this.model.inputs.length > 0) {
      return this.model.inputs[0].shape;
    }
    return null;
  }

  // Get model output shape for debugging
  getOutputShape() {
    if (this.model && this.model.outputs && this.model.outputs.length > 0) {
      return this.model.outputs[0].shape;
    }
    return null;
  }
}