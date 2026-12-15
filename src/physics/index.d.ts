import type {Object3D,BufferGeometry} from "three";
import type {Rig} from "../index.js";

type Vec = [number,number,number];
type Quat = [number,number,number,number];
type Transform = {p:Vec;q?:Quat};
type Shape = ({size:Vec; radius?:never}|{radius:number; size?:never}) & {
  offset?:Vec; orientation?:Quat; mass?:number; density?:number;
  friction?:number; staticFriction?:number; elasticity?:number;
};
type Properties = {mass:number; inertia:Vec; center:Vec};
type Load = {force?:Vec; torque?:Vec; point?:Vec};
export interface PhysicsFrame {
  p:Vec; q:Quat; v:Vec; w:Vec; a:Vec; com:Vec;
}
export type PhysicsBody = (Shape|{parts:Shape[]}) & {
  id:string; p?:Vec; q?:Quat; anchored?:boolean; groups?:number; ccd?:boolean;
  velocity?:Vec; angularVelocity?:Vec; pose?:(seconds:number)=>Transform;
  loads?:(seconds:number,frame:PhysicsFrame,properties:Properties,dt:number)=>Load|Load[]|null;
};
export type PhysicsJoint = {a:string;b:string;anchorA?:Vec;anchorB?:Vec;collide?:boolean} & (
  | {type:"HingeConstraint";axis?:Vec;limits?:[number,number];fromPose?:boolean}
  | {type:"RopeConstraint";length:number}
  | {type:"SpringConstraint";freeLength:number;stiffness:number;damping:number}
  | {type:"WeldConstraint"|"BallSocketConstraint"}
  | {type:"WeldConstraint";breakStress:number;area:number;sectionModulus?:number}
);
export type SoftSurface = {
  id:string;p:Vec;mass?:number;frequency?:number;damping?:number;drag?:number;radius?:number;
  pin?:(rest:Vec,index:number)=>boolean;
  target?:(seconds:number,rest:Vec,index:number)=>Vec;
  force?:(seconds:number,p:Vec,v:Vec,index:number)=>Vec|null;
} & ({kind:"cloth";grid:[number,number];u:Vec;v:Vec;selfContacts?:boolean;air?:WindField & {density:number;drag?:number}}
  |{kind:"cushion";grid:Vec;size:Vec;model?:"constraints"|"neoHookean"|"corotational";youngModulus?:number;poissonRatio?:number});
export interface PhysicsScene {
  quality?:"standard"|"high";
  duration:number; hz?:number; gravity?:number; bodies?:PhysicsBody[]; joints?:PhysicsJoint[]; soft?:SoftSurface[];
  impulses?:{id:string;time:number;point?:Vec;impulse?:Vec;angularImpulse?:Vec}[];
}
export interface PhysicsClip {
  hz:number; steps:number; tracks:Record<string,PhysicsFrame[]>;
  properties:Record<string,Properties>;
  surfaces:Record<string,{indices:number[];frames:number[][]}>;
  seams:{a:string;b:string;peak:number;time:number|null}[];
  events:{time:number;a:string;b:string;impulse:number;point?:Vec}[];
}
type Snapshot = Record<string,{p:Vec;q:Quat;size:Vec;pivot:Vec;parent:string}>;
/** BlockRig extra. Pass initialized @dimforge/rapier3d-compat. No solver is required in render workers. */
export function bakePhysics(R:{World:new (...args:any[])=>unknown;RigidBodyDesc:unknown;ColliderDesc:unknown;JointData:unknown},scene:PhysicsScene):PhysicsClip;
export function samplePhysics(clip:PhysicsClip,id:string,seconds:number):PhysicsFrame;
export function applyPhysics(clip:PhysicsClip,seconds:number,bindings:Record<string,Object3D>):void;
export function applySurface(clip:PhysicsClip,id:string,seconds:number,geometry:BufferGeometry):BufferGeometry;
export function captureBody(rig:Rig):Snapshot;
export function physicsActor(id:string,sample:(seconds:number)=>Snapshot,options?:{ragdoll?:boolean;group?:number;density?:number;limbLimits?:boolean}):{bodies:PhysicsBody[];joints:PhysicsJoint[]};
export function applyRagdoll(rig:Rig,id:string,clip:PhysicsClip,seconds:number):void;

export interface WaterClip {
  grid:[number,number];origin:Vec;cell:number;hz:number;steps:number;
  gravity:number;density:number;frames:number[][];
}
export interface WindField {
  wind?:Vec;gust?:number;seed?:number;
}
export function bakeWater(options:{
  method?:"muscl"|"rusanov";
  grid:[number,number];origin?:Vec;cell?:number;hz?:number;duration:number;gravity?:number;density?:number;
  initial:(x:number,z:number)=>{depth:number;flow?:[number,number]};
}):WaterClip;
export function sampleWater(clip:WaterClip,t:number,p:Vec):{height:number;depth:number;velocity:Vec;pressure:number}|null;
export function windAt(field:WindField,t:number,p:Vec):Vec;
export function fluidLoads(options:WindField & {
  airDensity?:number;water?:WaterClip;
  probes:{offset?:Vec;sphereRadius?:number;draft?:number;volume?:number;area?:number;drag?:number;lift?:number;normal?:Vec}[];
}):(t:number,frame:PhysicsFrame,properties?:Properties,dt?:number)=>Load[];
