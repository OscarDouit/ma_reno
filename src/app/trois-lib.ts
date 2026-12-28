/** Ce que l'application utilise de three.js, et rien d'autre : ce fichier part dans un morceau à part (voir trois.ts). */
export {
  AdditiveBlending, AmbientLight, Box3, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, Color, ColorManagement,
  CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, FrontSide, Group, HemisphereLight,
  InstancedMesh, LineBasicMaterial, LineSegments, LinearSRGBColorSpace, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  MOUSE, Object3D, OrthographicCamera, PCFShadowMap, PCFSoftShadowMap, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Quaternion,
  Raycaster, RectAreaLight, RepeatWrapping, Scene, Shape, ShapeGeometry, ShapeUtils, SphereGeometry, Spherical, Sprite, SpriteMaterial, SRGBColorSpace,
  TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three';
export { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
export { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
// le dessin de la maquette et de ses matériaux ne sert qu'avec three.js
export * as MQ from './maquette';
export * as TX from './tex';
export * as WK from './walk';
