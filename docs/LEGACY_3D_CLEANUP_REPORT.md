# Legacy 3D Cleanup Report

## 1. Summary of Cleaned Code
- Removed redundant full-opacity Three.js background draws in favor of high-definition static image backdrops (`imagePath`).
- Fixed main menu backdrop fallback from `SC_HOSPITAL_01` to `SC_MOTHERSHIP_01`.

## 2. Retained Compatibility Architecture
- **Layer 1 Hotspot Raycasting**: Maintained lightweight Three.js raycasting infrastructure for precise click and hover detection over scene hotspots.
- **WebGL Capability Reporting**: Maintained diagnostics fallback for environments without WebGL support.
