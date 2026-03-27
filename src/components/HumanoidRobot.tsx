import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sphere, Cylinder, Capsule, Float } from '@react-three/drei';
import * as THREE from 'three';

export type Expression = 'happy' | 'thinking' | 'talking' | 'sad' | 'surprised' | 'neutral';

interface HumanoidRobotProps {
  expression: Expression;
  isTalking?: boolean;
}

export const HumanoidRobot: React.FC<HumanoidRobotProps> = ({ expression, isTalking }) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    
    if (headRef.current) {
      // Subtle head movement
      headRef.current.rotation.y = Math.sin(t * 0.5) * 0.1;
      headRef.current.rotation.x = Math.sin(t * 0.3) * 0.05;
    }

    // Eye blinking
    if (leftEyeRef.current && rightEyeRef.current) {
      const blink = Math.sin(t * 0.5) > 0.98 ? 0.1 : 1;
      leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, blink, 0.2);
      rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, blink, 0.2);
    }

    // Mouth movement for talking
    if (mouthRef.current) {
      if (isTalking) {
        mouthRef.current.scale.y = 0.5 + Math.abs(Math.sin(t * 15)) * 1.5;
      } else {
        mouthRef.current.scale.y = THREE.MathUtils.lerp(mouthRef.current.scale.y, 1, 0.1);
      }
    }
  });

  const Face = () => (
    <group position={[0, 0, 0.41]}>
      {/* Eyes */}
      <group ref={leftEyeRef} position={[-0.15, 0.05, 0]}>
        <mesh>
          <circleGeometry args={[0.04, 32]} />
          <meshBasicMaterial color="#00f2ff" />
        </mesh>
      </group>
      <group ref={rightEyeRef} position={[0.15, 0.05, 0]}>
        <mesh>
          <circleGeometry args={[0.04, 32]} />
          <meshBasicMaterial color="#00f2ff" />
        </mesh>
      </group>

      {/* Mouth */}
      <group ref={mouthRef} position={[0, -0.1, 0]}>
        {expression === 'happy' || isTalking ? (
          <mesh>
            <circleGeometry args={[0.06, 32]} />
            <meshBasicMaterial color="#00f2ff" />
          </mesh>
        ) : expression === 'sad' ? (
          <mesh rotation={[0, 0, Math.PI]}>
            <ringGeometry args={[0.05, 0.07, 32, 1, 0, Math.PI]} />
            <meshBasicMaterial color="#00f2ff" side={THREE.DoubleSide} />
          </mesh>
        ) : (
          <mesh>
            <planeGeometry args={[0.1, 0.01]} />
            <meshBasicMaterial color="#00f2ff" />
          </mesh>
        )}
      </group>
    </group>
  );

  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
      <group ref={groupRef}>
        {/* Head */}
        <group ref={headRef} position={[0, 1.2, 0]}>
          <Sphere args={[0.4, 32, 32]} scale={[1, 1.1, 0.9]}>
            <meshStandardMaterial color="#f0f0f0" roughness={0.1} metalness={0.8} />
          </Sphere>
          <Face />
          {/* Neck */}
          <Cylinder args={[0.1, 0.12, 0.2]} position={[0, -0.45, 0]}>
            <meshStandardMaterial color="#333" />
          </Cylinder>
        </group>

        {/* Torso */}
        <Capsule args={[0.3, 0.6, 4, 32]} position={[0, 0.4, 0]}>
          <meshStandardMaterial color="#f0f0f0" roughness={0.1} metalness={0.8} />
        </Capsule>

        {/* Shoulders & Arms */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.45, 0.7, 0]}>
            <Sphere args={[0.12, 16, 16]}>
              <meshStandardMaterial color="#333" />
            </Sphere>
            <group rotation={[0, 0, side * 0.2]}>
              <Capsule args={[0.08, 0.4, 4, 16]} position={[0, -0.3, 0]}>
                <meshStandardMaterial color="#f0f0f0" />
              </Capsule>
            </group>
          </group>
        ))}

        {/* Legs (Floating style) */}
        {[-1, 1].map((side) => (
          <group key={side} position={[side * 0.2, -0.1, 0]}>
            <Capsule args={[0.1, 0.5, 4, 16]} position={[0, -0.3, 0]}>
              <meshStandardMaterial color="#f0f0f0" />
            </Capsule>
          </group>
        ))}

        {/* Glow effect */}
        <pointLight position={[0, 0.5, 0.5]} intensity={0.5} color="#00f2ff" />
      </group>
    </Float>
  );
};
