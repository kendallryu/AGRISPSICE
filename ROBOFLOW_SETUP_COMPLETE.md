# 🚀 Complete Roboflow Setup Guide

## Current Issue
Your API key `UHr2F3OiSmAJlzwhS6Yx` is not a valid Roboflow API key format.

## ✅ Step-by-Step Fix

### Step 1: Create Roboflow Account
1. Go to https://app.roboflow.com/
2. Sign up for a free account
3. Verify your email

### Step 2: Create New Project
1. Click "Create New Project"
2. **Project Name**: "Garlic Classification"
3. **Project Type**: "Object Detection"
4. **Workspace**: Choose your workspace
5. Click "Create Project"

### Step 3: Upload Training Data
1. **Upload Images**: Add 10-20 garlic images
2. **Label Images**: 
   - Draw bounding boxes around garlic
   - Label as "Class A", "Class B", or "Class C"
3. **Split Dataset**: 
   - Train: 70%
   - Valid: 20% 
   - Test: 10%

### Step 4: Train Model
1. Click "Train Model"
2. Choose "YOLOv8" (recommended)
3. Click "Start Training"
4. Wait for training to complete (5-10 minutes)

### Step 5: Deploy Model
1. Go to "Deploy" tab
2. Click "Deploy Model"
3. Choose "REST API"
4. Copy the API key and project details

### Step 6: Update Configuration
Replace in `config/roboflow.ts`:

```typescript
export const ROBOFLOW_CONFIG = {
  API_KEY: 'rf_YOUR_ACTUAL_API_KEY_HERE', // From Deploy tab
  PROJECT_ID: 'your-project-id', // From your project URL
  MODEL_VERSION: '1', // Usually 1 for first deployment
  CONFIDENCE_THRESHOLD: 0.5,
  OVERLAP_THRESHOLD: 0.5,
};
```

## 🧪 Test Your Setup

1. **Update your config** with real values
2. **Run your app**
3. **Tap "Test Roboflow API"**
4. **Check console** for success

## 📋 Expected API Key Format
- **Starts with**: `rf_`
- **Length**: 30+ characters
- **Example**: `rf_1234567890abcdef1234567890abcdef`

## 🔧 Quick Test Commands

```bash
# Check your current config
cat config/roboflow.ts

# Test API key format
node -e "console.log('API Key:', 'UHr2F3OiSmAJlzwhS6Yx'.startsWith('rf_'))"
```

## 🆘 Need Help?

If you're still having issues:
1. **Check Roboflow Dashboard**: Make sure project exists
2. **Verify API Key**: Go to Settings → API Key
3. **Check Model Status**: Make sure model is deployed
4. **Test with Sample**: Use Roboflow's test interface

## 🎯 Alternative: Use Mock Model

If you want to test the app without Roboflow:
1. The app is already configured to use mock model
2. Mock model provides realistic Class A/B/C results
3. All features work except real AI classification
