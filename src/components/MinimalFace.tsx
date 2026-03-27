import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

export type Expression = 'happy' | 'thinking' | 'talking' | 'sad' | 'surprised' | 'neutral';

interface MinimalFaceProps {
  expression: Expression;
  isTalking?: boolean;
}

export const MinimalFace: React.FC<MinimalFaceProps> = ({ expression, isTalking }) => {
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    
    // Eye blinking
    if (leftEyeRef.current && rightEyeRef.current) {
      const blink = Math.sin(t * 0.5) > 0.98 ? 0.1 : 1;
      leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, blink, 0.2);
      rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, blink, 0.2);
    }

    // Blinking logic
    const blinkTime = t % 4; // Every 4 seconds
    const isBlinking = blinkTime > 3.8;
    const blinkScale = isBlinking ? 0.1 : 1;
    
    if (leftEyeRef.current) leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, blinkScale, 0.3);
    if (rightEyeRef.current) rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, blinkScale, 0.3);

    // Mouth movement for talking
    if (mouthRef.current) {
      if (isTalking) {
        // Smooth, rhythmic pulse for a "designed" feel
        const pulse = Math.abs(Math.sin(t * 16));
        mouthRef.current.scale.y = 1 + pulse * 1.4;
        mouthRef.current.scale.x = 1 - pulse * 0.15;
        // Subtle vertical offset to ground the movement
        mouthRef.current.position.y = -0.4 - (pulse * 0.05);
      } else {
        mouthRef.current.scale.y = THREE.MathUtils.lerp(mouthRef.current.scale.y, 1, 0.1);
        mouthRef.current.scale.x = THREE.MathUtils.lerp(mouthRef.current.scale.x, 1, 0.1);
        mouthRef.current.position.y = THREE.MathUtils.lerp(mouthRef.current.position.y, -0.4, 0.1);
      }
    }
  });

  const faceColor = "#00f2ff";

  return (
    <Float speed={2} rotationIntensity={0.1} floatIntensity={0.2}>
      <group position={[0, 0, 0]}>
        {/* Left Eye - Vertical Capsule */}
        <group ref={leftEyeRef} position={[-0.4, 0.2, 0]}>
          <RoundedBox args={[0.2, 0.4, 0.05]} radius={0.1} smoothness={4}>
            <meshBasicMaterial color={faceColor} />
          </RoundedBox>
        </group>

        {/* Right Eye - Vertical Capsule */}
        <group ref={rightEyeRef} position={[0.4, 0.2, 0]}>
          <RoundedBox args={[0.2, 0.4, 0.05]} radius={0.1} smoothness={4}>
            <meshBasicMaterial color={faceColor} />
          </RoundedBox>
        </group>

        {/* Mouth - Horizontal Capsule */}
        <group ref={mouthRef} position={[0, -0.3, 0]}>
          <RoundedBox args={[0.4, 0.15, 0.05]} radius={0.07} smoothness={4}>
            <meshBasicMaterial color={faceColor} />
          </RoundedBox>
        </group>

        {/* Glow Light */}
        <pointLight position={[0, 0, 0.5]} intensity={2} color={faceColor} />
      </group>
    </Float>
  );
};
