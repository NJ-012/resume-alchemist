"use client";
import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Line } from '@react-three/drei';
import * as THREE from 'three';

function fibonacciSphere(count: number, radius: number) {
    const points = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {
        const y = 1 - (i / (count - 1)) * 2;
        const r = Math.sqrt(1 - y * y);
        const theta = goldenAngle * i;
        points.push([radius * r * Math.cos(theta), radius * y, radius * r * Math.sin(theta)]);
    }
    return points;
}

interface SkillNodeProps {
    skill: string;
    type: 'yours' | 'required' | 'missing';
    position: number[];
    onClick: (skill: string, type: 'yours' | 'required' | 'missing') => void;
    onHover: (hovered: boolean) => void;
}

const Node = ({ skill, type, position, onClick, onHover }: SkillNodeProps) => {
    const meshRef = useRef<THREE.Mesh>(null);
    const materialRef = useRef<THREE.MeshStandardMaterial>(null);
    const [hovered, setHovered] = useState(false);
    const [clicked, setClicked] = useState(false);

    // Constants based on type
    const isYours = type === 'yours';
    const isRequired = type === 'required';
    const isMissing = type === 'missing';

    const radius = isYours ? 0.12 : 0.10;
    const baseColor = isYours ? "#C9A84C" : isRequired ? "#A0A0C0" : "#A78BFA";
    const emissiveColor = isYours ? "#C9A84C" : "#000000";
    const startWireframe = isMissing;
    const startOpacity = isMissing ? 0.4 : 1.0;

    useFrame((state) => {
        if (!meshRef.current || !materialRef.current) return;

        // Scale Logic
        const targetScale = hovered ? 1.5 : (clicked ? 1.3 : 1.0);
        meshRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);

        // Missing pulse animation
        if (isMissing && !clicked && !hovered) {
            const pulse = 1.0 + Math.sin(state.clock.elapsedTime * 2) * 0.1;
            meshRef.current.scale.set(targetScale * pulse, targetScale * pulse, targetScale * pulse);
        }

        // Missing Click Animation: wireframe to solid gold
        if (isMissing && clicked) {
            materialRef.current.opacity += (1.0 - materialRef.current.opacity) * 0.1;
            materialRef.current.color.lerp(new THREE.Color("#C9A84C"), 0.1);
            materialRef.current.wireframe = false;
        }
    });

    return (
        <mesh
            ref={meshRef}
            position={position as [number, number, number]}
            onPointerOver={(e) => {
                e.stopPropagation();
                setHovered(true);
                onHover(true);
            }}
            onPointerOut={(e) => {
                setHovered(false);
                onHover(false);
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (isMissing) {
                    setClicked(true);
                    // Auto-revert click state after 2 seconds
                    setTimeout(() => setClicked(false), 2000);
                }
                onClick(skill, type);
            }}
        >
            <sphereGeometry args={[radius, 32, 32]} />
            <meshStandardMaterial
                ref={materialRef}
                color={baseColor}
                emissive={emissiveColor}
                emissiveIntensity={isYours ? 0.4 : 0}
                wireframe={startWireframe}
                transparent={isMissing}
                opacity={startOpacity}
            />
            {isYours && <pointLight color="#C9A84C" distance={0.5} intensity={0.5} />}

            {hovered && (
                <Html distanceFactor={15} zIndexRange={[100, 0]}>
                    <div className="bg-[var(--panel)] border border-[var(--gold)] px-3 py-1.5 rounded-md text-xs text-white whitespace-nowrap shadow-2xl pointer-events-none">
                        <span className="font-bold">{skill}</span>
                        <span className={`ml-2 px-1.5 py-0.5 text-[8px] uppercase rounded font-bold
              ${isYours ? "bg-[var(--gold)]/20 text-[var(--gold)] border border-[var(--gold)]/30" :
                                isRequired ? "bg-gray-500/20 text-gray-300 border border-gray-500/30" :
                                    "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                            }
            `}>
                            {type}
                        </span>
                    </div>
                </Html>
            )}
        </mesh>
    );
};

interface Props {
    yourSkills: string[];
    requiredSkills: string[];
    missingSkills: string[];
    onSkillClick: (skill: string, type: 'yours' | 'required' | 'missing') => void;
}

export default function SkillConstellation({ yourSkills, requiredSkills, missingSkills, onSkillClick }: Props) {
    const [isHovering, setIsHovering] = useState(false);

    const { nodes, lines } = useMemo(() => {
        // Dedup and extract unique skills
        const uniqueSkills = Array.from(new Set([...yourSkills, ...requiredSkills, ...missingSkills]));
        const positions = fibonacciSphere(uniqueSkills.length, 2.5);

        const nodesData = uniqueSkills.map((skill, index) => {
            let type: 'yours' | 'required' | 'missing' = 'required';
            if (yourSkills.includes(skill)) type = 'yours';
            else if (missingSkills.includes(skill)) type = 'missing';

            return {
                skill,
                type,
                position: positions[index]
            };
        });

        const linesData = [];

        // Connect your skills intelligently (distance thresholding to prevent messiness)
        const yours = nodesData.filter(n => n.type === 'yours');
        for (let i = 0; i < yours.length; i++) {
            for (let j = i + 1; j < yours.length; j++) {
                const pos1 = new THREE.Vector3(...yours[i].position);
                const pos2 = new THREE.Vector3(...yours[j].position);
                if (pos1.distanceTo(pos2) < 3.5) {
                    linesData.push({
                        points: [yours[i].position, yours[j].position] as [[number, number, number], [number, number, number]],
                        color: "#C9A84C",
                        opacity: 0.15
                    });
                }
            }
        }

        // Connect Missing to nearest Required/Yours
        const missing = nodesData.filter(n => n.type === 'missing');
        const required = nodesData.filter(n => n.type === 'required' || n.type === 'yours');

        missing.forEach(m => {
            let nearest: any = null;
            let minDist = Infinity;
            const mPos = new THREE.Vector3(...m.position);

            required.forEach(r => {
                const dist = mPos.distanceTo(new THREE.Vector3(...r.position));
                if (dist < minDist) {
                    minDist = dist;
                    nearest = r;
                }
            });

            if (nearest) {
                linesData.push({
                    points: [m.position, nearest.position] as [[number, number, number], [number, number, number]],
                    color: "#A78BFA",
                    opacity: 0.2
                });
            }
        });

        return { nodes: nodesData, lines: linesData };
    }, [yourSkills, requiredSkills, missingSkills]);

    return (
        <Canvas camera={{ position: [0, 0, 8], fov: 45 }} style={{ background: 'transparent' }}>
            <ambientLight intensity={0.3} />
            <directionalLight position={[5, 5, 5]} intensity={0.8} />
            <pointLight position={[0, 0, 0]} color="#C9A84C" intensity={0.5} />

            {nodes.map(node => (
                <Node
                    key={node.skill}
                    {...node}
                    onClick={onSkillClick}
                    onHover={setIsHovering}
                />
            ))}

            {lines.map((line, i) => (
                <Line
                    key={i}
                    points={line.points}
                    color={line.color}
                    transparent
                    opacity={line.opacity}
                    lineWidth={1}
                />
            ))}

            <OrbitControls
                makeDefault
                enableRotate={true}
                enableZoom={false}
                dampingFactor={0.05}
                autoRotate={!isHovering}
                autoRotateSpeed={0.3}
            />
        </Canvas>
    );
}
