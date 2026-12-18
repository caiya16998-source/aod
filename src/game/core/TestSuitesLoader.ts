export type TestSuiteKind =
  | 'engine'
  | 'scene'
  | 'character'
  | 'interaction'
  | 'system';

export async function loadEngineTestSuite() {
  return import('../../data/chapters/chapter01/engineTest');
}

export async function loadSceneTestSuite() {
  return import('../../data/scenes/sceneTest');
}

export async function loadCharacterTestSuite() {
  return import('../../data/characters/characterTest');
}

export async function loadInteractionTestSuite() {
  return import('../../data/interaction/interactionTest');
}

export async function loadSystemTestSuite() {
  return import('../../data/system/systemTest');
}
