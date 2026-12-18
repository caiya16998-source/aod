# Final 3D Residual Audit

## 1. Overview
This document details the comprehensive audit of legacy 3D rendering elements and residuals following the migration of 《末日方舟》 to the high-definition static image scene system.

## 2. Root Cause Analysis of Main Menu Hospital Background Issue
- **Symptom**: Preview screenshots indicated that the main menu backdrop occasionally displayed `SC_HOSPITAL_01` (the neurological hospital consulting room).
- **Root Cause**: `GameViewport` in `mode="backdrop"` evaluated `currentScene = engine.sceneManager.getScene(state.currentSceneId)`. Upon initial load before entering chapter 1, `state.currentSceneId` defaulted to `SC_HOSPITAL_01`, causing the hospital image to be rendered as the main menu background.
- **Resolution**: Updated `GameViewport` so that when `mode === 'backdrop'`, it forces the epic deep space mothership asset (`/assets/scenes/ch09/SC_MOTHERSHIP_01.jpeg`) as the main menu background, ensuring an immersive hard sci-fi presentation.

## 3. Residual Three.js Usage Audit
- **Retained**: Three.js rendering canvas is retained at low opacity (`0.42`) when a scene is active to support Layer 1 hotspot raycasting, 3D-to-2D screen coordinate projection, and WebGL capability detection.
- **Cleaned**: All redundant render loops and full-opacity 3D geometric scene rendering have been subordinated to the high-definition static background images.
