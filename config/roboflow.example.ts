// Example Roboflow Configuration
// Copy this file to roboflow.ts and update with your actual values

export const ROBOFLOW_CONFIG = {
  // Get this from https://app.roboflow.com/settings
  API_KEY: 'rf_1234567890abcdef1234567890abcdef12345678',
  
  // Get this from your project URL: https://app.roboflow.com/workspace/PROJECT_ID/version
  PROJECT_ID: 'garlic-classification',
  
  // Get this from your project URL: https://app.roboflow.com/workspace/project/VERSION
  MODEL_VERSION: '1',
  
  // Adjust these based on your model's performance
  CONFIDENCE_THRESHOLD: 0.5,
  OVERLAP_THRESHOLD: 0.5,
};

// Map your Roboflow class names to garlic quality classes
export const CLASS_MAPPING: { [key: string]: string } = {
  // Example mappings - update these to match your model's class names
  'class_a': 'Large',    // CLASS A = High Quality (Large)
  'class_b': 'Medium',   // CLASS B = Medium Quality (Medium)
  'class_c': 'Small',    // CLASS C = Low Quality (Small)
  'CLASS A': 'Large',
  'CLASS B': 'Medium',
  'CLASS C': 'Small',
  'Class A': 'Large',
  'Class B': 'Medium',
  'Class C': 'Small',
};
