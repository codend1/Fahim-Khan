import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sphere, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

export type Expression = 'happy' | 'thinking' | 'talking' | 'sad' | 'surprised' | 'neutral';

interface RobotV2Props {
  expression: Expression;
  isTalking?: boolean;
}

export const RobotV2: React.FC<RobotV2Props> = ({ expression, isTalking }) => {
  const groupRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    
    if (groupRef.current) {
      // Gentle floating and squashing
      groupRef.current.position.y = Math.sin(t * 1.5) * 0.1;
      groupRef.current.scale.y = 1 + Math.sin(t * 3) * 0.02;
      groupRef.current.scale.x = 1 - Math.sin(t * 3) * 0.02;
    }

    // Eye animations
    if (leftEyeRef.current && rightEyeRef.current) {
      if (expression === 'happy') {
        leftEyeRef.current.scale.y = 0.2;
        rightEyeRef.current.scale.y = 0.2;
      } else {
        const blink = Math.sin(t * 0.5) > 0.98 ? 0.1 : 1;
        leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, blink, 0.2);
        rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, blink, 0.2);
      }
    }

    // Mouth movement for talking
    if (mouthRef.current) {
      if (isTalking) {
        mouthRef.current.scale.y = 0.5 + Math.abs(Math.sin(t * 15)) * 1.5;
        mouthRef.current.scale.x = 1 + Math.abs(Math.sin(t * 15)) * 0.2;
      } else {
        mouthRef.current.scale.y = THREE.MathUtils.lerp(mouthRef.current.scale.y, 1, 0.1);
        mouthRef.current.scale.x = THREE.MathUtils.lerp(mouthRef.current.scale.x, 1, 0.1);
      }
    }
  });

  const Face = () => {
    return (
      <group position={[0, 0, 0.81]}>
        {/* Eyes - Expressive shapes */}
        <group ref={leftEyeRef} position={[-0.3, 0.1, 0]}>
          {expression === 'happy' ? (
             <group rotation={[0, 0, Math.PI / 4]}>
                <mesh position={[0, 0.05, 0]}>
                  <planeGeometry args={[0.25, 0.06]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, -0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <planeGeometry args={[0.25, 0.06]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
             </group>
          ) : expression === 'surprised' ? (
            <mesh>
              <circleGeometry args={[0.15, 32]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          ) : (
            <mesh>
              <circleGeometry args={[0.1, 32]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          )}
        </group>
        
        <group ref={rightEyeRef} position={[0.3, 0.1, 0]}>
          {expression === 'happy' ? (
             <group rotation={[0, 0, -Math.PI / 4]}>
                <mesh position={[0, 0.05, 0]}>
                  <planeGeometry args={[0.25, 0.06]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                <mesh position={[0, -0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <planeGeometry args={[0.25, 0.06]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
             </group>
          ) : expression === 'surprised' ? (
            <mesh>
              <circleGeometry args={[0.15, 32]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          ) : (
            <mesh>
              <circleGeometry args={[0.1, 32]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          )}
        </group>

        {/* Mouth */}
        <group ref={mouthRef} position={[0, -0.25, 0]}>
          {expression === 'happy' || expression === 'talking' || expression === 'surprised' ? (
            <mesh>
              <circleGeometry args={[0.2, 32]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          ) : expression === 'sad' ? (
            <mesh rotation={[0, 0, Math.PI]}>
              <ringGeometry args={[0.12, 0.16, 32, 1, 0, Math.PI]} />
              <meshBasicMaterial color="#ffffff" side={THREE.DoubleSide} />
            </mesh>
          ) : (
            <mesh>
              <planeGeometry args={[0.25, 0.04]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          )}
        </group>
      </group>
    );
  };

  return (
    <group ref={groupRef}>
      {/* Blob Body - Squishy and dark */}
      <Sphere args={[1, 64, 64]} scale={[1.2, 1, 0.8]}>
        <MeshDistortMaterial 
          color="#1a1a1a" 
          speed={2} 
          distort={0.25} 
          roughness={0.2} 
          metalness={0.1}
        />
      </Sphere>
      
      {/* Outline Effect */}
      <Sphere args={[1.02, 64, 64]} scale={[1.2, 1, 0.8]}>
        <meshBasicMaterial color="#000000" side={THREE.BackSide} />
      </Sphere>
      
      <Face />
    </group>
  );
};
