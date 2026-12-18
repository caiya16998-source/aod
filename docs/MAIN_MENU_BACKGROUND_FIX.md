# Main Menu Background Fix

## 1. Issue
The main menu backdrop previously evaluated `currentScene` based on `state.currentSceneId`, which defaulted to `SC_HOSPITAL_01` (hospital clinical room), causing an inappropriate hospital background to show behind the title screen.

## 2. Fix Implementation
In `GameViewport.tsx`, when `mode === 'backdrop'`, the viewport now forces the cinematic deep space mothership asset (`/assets/scenes/ch09/SC_MOTHERSHIP_01.jpeg`) as the backdrop image.

## 3. Result
The main menu now displays an epic hard sci-fi interstellar view, completely eliminating the unintended hospital background.
