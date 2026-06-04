# Roboflow Integration Setup Guide

This guide will help you integrate your existing Roboflow garlic classification project with this React Native app.

## Prerequisites

- A Roboflow account with a trained garlic classification model
- Your Roboflow project should be published and ready for inference

## Step 1: Get Your Roboflow Credentials

1. **Go to your Roboflow project**: https://app.roboflow.com/
2. **Navigate to your garlic classification project**
3. **Go to the "Deploy" tab**
4. **Copy your API key**:
   - Go to Settings → API Keys
   - Copy your private API key
5. **Get your Project ID**:
   - Look at your project URL: `https://app.roboflow.com/your-workspace/PROJECT_ID/VERSION`
   - Copy the PROJECT_ID part
6. **Get your Model Version**:
   - Look at your project URL: `https://app.roboflow.com/your-workspace/PROJECT_ID/VERSION`
   - Copy the VERSION number (usually 1, 2, 3, etc.)

## Step 2: Configure the App

1. **Open `config/roboflow.ts`**
2. **Replace the placeholder values**:

```typescript
export const ROBOFLOW_CONFIG = {
  API_KEY: 'YOUR_ACTUAL_API_KEY_HERE',
  PROJECT_ID: 'YOUR_ACTUAL_PROJECT_ID_HERE', 
  MODEL_VERSION: 'YOUR_ACTUAL_VERSION_HERE',
  CONFIDENCE_THRESHOLD: 0.5,
  OVERLAP_THRESHOLD: 0.5,
};
```

3. **Update the class mapping** in the same file:

```typescript
export const CLASS_MAPPING: { [key: string]: string } = {
  // Map your Roboflow class names to garlic quality classes
  'class_a': 'Large',    // CLASS A = High Quality (Large)
  'class_b': 'Medium',   // CLASS B = Medium Quality (Medium)
  'class_c': 'Small',    // CLASS C = Low Quality (Small)
  'CLASS A': 'Large',
  'CLASS B': 'Medium',
  'CLASS C': 'Small',
  // Add more mappings as needed
};
```

## Step 3: Test the Integration

1. **Run the app**: `npm start`
2. **Test the camera functionality**
3. **Take a photo of garlic**
4. **Check the console logs** for Roboflow API responses
5. **Verify the classification results**

## Troubleshooting

### Common Issues:

1. **"Roboflow API error: 401"**
   - Check your API key is correct
   - Make sure your API key has the right permissions

2. **"Roboflow API error: 404"**
   - Check your Project ID is correct
   - Make sure your model version exists

3. **"No predictions found"**
   - Lower the confidence threshold
   - Check your class mapping
   - Verify your model is trained for the objects you're testing

4. **"Failed to convert image to base64"**
   - Make sure react-native-fs is properly installed
   - Check camera permissions

### Debug Information:

The app logs detailed information to help debug:
- API requests and responses
- Prediction confidence scores
- Class mapping results
- Final classifications

## Model Requirements

Your Roboflow model should:
- Be trained on garlic images
- Have classes that can be mapped to Small/Medium/Large
- Be published and ready for inference
- Have reasonable confidence scores (0.5+ recommended)

## Performance Notes

- Roboflow inference happens in the cloud
- Requires internet connection
- First prediction may be slower due to cold start
- Consider caching results for better UX

## Security

- Keep your API key secure
- Don't commit API keys to version control
- Consider using environment variables for production
