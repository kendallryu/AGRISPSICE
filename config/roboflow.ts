// Roboflow Configuration
// Replace these values with your actual Roboflow project details

export const ROBOFLOW_CONFIG = {
  // Your Roboflow API Key (get from https://app.roboflow.com/settings)
  API_KEY: 'UHr2F3OiSmAJlzwhS6Yx',
  
  // Your Roboflow Project ID (found in your project URL)
  PROJECT_ID: 'garlic-class-dataset-l959l', // Replace with your actual project ID
  
  // Your Model Version (e.g., '1', '2', '3', etc.)
  MODEL_VERSION: '1', // Make sure this matches your deployed model version
  
  // Confidence threshold for predictions (0.0 to 1.0)
  CONFIDENCE_THRESHOLD: 0.5,
  
  // Overlap threshold for non-maximum suppression (0.0 to 1.0)
  OVERLAP_THRESHOLD: 0.5,
};

// Class mapping from your Roboflow model to GarlicQuality
export const CLASS_MAPPING: { [key: string]: string } = {
  // Map your Roboflow class names to garlic quality classes
  'class-a': 'Class A',    // CLASS A = High Quality
  'class-b': 'Class B',    // CLASS B = Medium Quality
  'class-c': 'Class C',    // CLASS C = Low Quality
  'CLASS A': 'Class A',
  'CLASS B': 'Class B',
  'CLASS C': 'Class C',
  'Class A': 'Class A',
  'Class B': 'Class B',
  'Class C': 'Class C',
  // Roboflow returns with hyphens
  'Class-A': 'Class A',
  'Class-B': 'Class B', 
  'Class-C': 'Class C',
  // Add more mappings based on your model's class names
};

// Instructions for setup:
/*
1. Go to https://app.roboflow.com/
2. Open your garlic classification project
3. Go to the "Deploy" tab
4. Copy your API key from the settings
5. Copy your project ID from the URL (e.g., if URL is https://app.roboflow.com/your-workspace/garlic-classification/1, the project ID is "garlic-classification")
6. Copy your model version number
7. Update the values above
8. Make sure your model is trained and published
*/
