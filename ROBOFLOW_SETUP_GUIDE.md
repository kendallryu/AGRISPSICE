# 🚀 Roboflow Setup Guide - Fix 403 Error

## Current Issue: 403 Forbidden Error

Your API key format is correct, but you're getting a 403 error. This usually means:

1. **Project Access Issue**: You don't have access to project `garlic-class-dataset-l959l`
2. **Model Not Deployed**: The model isn't published/deployed
3. **Wrong Project ID**: The project ID might be incorrect

## 🔧 Solution Steps

### Option 1: Fix Existing Project

1. **Go to Roboflow Dashboard**
   - Visit: https://app.roboflow.com/
   - Login with your account

2. **Find Your Project**
   - Look for project: `garlic-class-dataset-l959l`
   - If you don't see it, you need to create a new one

3. **Check Project Status**
   - Open the project
   - Go to "Deploy" tab
   - Make sure model is trained and published
   - Copy the correct Project ID and Model Version

### Option 2: Create New Project

1. **Create New Project**
   - Go to https://app.roboflow.com/
   - Click "Create New Project"
   - Name: "Garlic Classification"
   - Type: "Object Detection"

2. **Upload Training Data**
   - Add garlic images
   - Label them as "Class A", "Class B", "Class C"
   - Train the model

3. **Deploy Model**
   - Go to "Deploy" tab
   - Click "Deploy Model"
   - Copy the new Project ID and API Key

4. **Update Config**
   - Update `config/roboflow.ts` with new values
   - Test again

## 🧪 Test Your Setup

After fixing the project:

1. **Run your app**
2. **Go to homepage**
3. **Tap "Test Roboflow API"**
4. **Check console for results**

## 📞 Need Help?

If you're still getting 403 errors:

1. **Check Project URL**: Make sure you can access the project in browser
2. **Verify API Key**: Go to https://app.roboflow.com/settings and copy fresh API key
3. **Check Model Status**: Ensure model is deployed and active
4. **Try Different Project**: Create a new project if needed

## 🔑 Quick Fix Commands

```bash
# Check your current config
cat config/roboflow.ts

# Test API connection
node -e "console.log('Testing...')"
```
