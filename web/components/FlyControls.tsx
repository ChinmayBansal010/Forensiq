import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

type FlyControlsProps = {
  moveSpeed: number;
  lookSensitivity: number;
  enabled: boolean;
};

export default function FlyControls({
  moveSpeed,
  lookSensitivity,
  enabled,
}: FlyControlsProps) {
  const { camera, gl } = useThree();
  const keys = useRef(new Set<string>());
  const dragging = useRef(false);
  const previousPointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!enabled) return;
    const element = gl.domElement;
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift", "control"].includes(key)) {
        event.preventDefault();
        keys.current.add(key);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase());
    const onBlur = () => {
      keys.current.clear();
      dragging.current = false;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      dragging.current = true;
      previousPointer.current = { x: event.clientX, y: event.clientY };
      element.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging.current) return;
      const dx = event.clientX - previousPointer.current.x;
      const dy = event.clientY - previousPointer.current.y;
      previousPointer.current = { x: event.clientX, y: event.clientY };
      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
      euler.y -= dx * lookSensitivity;
      euler.x -= dy * lookSensitivity;
      euler.x = THREE.MathUtils.clamp(euler.x, -Math.PI * 0.495, Math.PI * 0.495);
      camera.quaternion.setFromEuler(euler);
    };
    const onPointerUp = () => { dragging.current = false; };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onPointerUp);
    element.addEventListener("pointercancel", onPointerUp);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
      keys.current.clear();
      dragging.current = false;
    };
  }, [camera, enabled, gl, lookSensitivity]);

  useFrame((_, delta) => {
    if (!enabled) return;
    const pressed = keys.current;
    const rotation = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
    const turnRate = 1.6 * delta;
    if (pressed.has("arrowleft")) rotation.y += turnRate;
    if (pressed.has("arrowright")) rotation.y -= turnRate;
    if (pressed.has("arrowup")) rotation.x += turnRate;
    if (pressed.has("arrowdown")) rotation.x -= turnRate;
    if (pressed.has("q")) rotation.z += turnRate;
    if (pressed.has("e")) rotation.z -= turnRate;
    rotation.x = THREE.MathUtils.clamp(rotation.x, -Math.PI * 0.495, Math.PI * 0.495);
    camera.quaternion.setFromEuler(rotation);

    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    const movement = new THREE.Vector3();
    if (pressed.has("w")) movement.add(forward);
    if (pressed.has("s")) movement.sub(forward);
    if (pressed.has("d")) movement.add(right);
    if (pressed.has("a")) movement.sub(right);
    if (pressed.has(" ")) movement.y += 1;
    if (pressed.has("control")) movement.y -= 1;
    if (pressed.has("shift")) movement.multiplyScalar(2.5);
    if (movement.lengthSq() > 0) {
      movement.normalize();
      camera.position.addScaledVector(movement, moveSpeed * delta);
    }
  });

  return null;
}
