import * as G from "three";

export function parasol(){
  const group=new G.Group();
  const fabric=(color:number)=>new G.MeshStandardMaterial({color,roughness:.66,side:G.DoubleSide});
  const red=fabric(0xe1113c), rose=fabric(0xff3654), cream=fabric(0xffdb95), pole=fabric(0x3c2035);
  const v=(i:number,u:number,t:number)=>{
    const a=(i+u)*Math.PI/6, r=.717*t, arc=Math.sin(Math.PI*u);
    return new G.Vector3(r*Math.cos(a),-.305*t*t+arc*t*t*(.023-.037*t**6),r*Math.sin(a));
  };
  const data=[[],[],[]] as number[][];
  for(let i=0;i<12;i++){
    for(let j=0;j<8;j++){
      for(let k=0;k<24;k++){
        const t=k/24, h=(k+1)/24,u=j/8,w=(j+1)/8;
        const pts=[v(i,u,t),v(i,u,h),v(i,w,h),v(i,w,t)];
        for(const q of [0,1,2,0,2,3])data[k===22?2:i%2].push(...pts[q].toArray());
      }
    }
    const line=new G.CatmullRomCurve3([0,.3,.6,.9,1.025].map(t=>v(i,0,t).setY(-.305*t*t-.006)));
    group.add(new G.Mesh(new G.TubeGeometry(line,18,.004,6,false),pole));
    const tip=new G.Mesh(new G.SphereGeometry(.012),cream);
    tip.position.copy(line.getPoint(1));group.add(tip);
    const rib=new G.LineCurve3(new G.Vector3(0,-.26,0),line.getPoint(.61));
    group.add(new G.Mesh(new G.TubeGeometry(rib,1,.005,6,false),cream));
  }
  data.forEach((d,i)=>{
    const geo=new G.BufferGeometry();
    geo.setAttribute("position",new G.Float32BufferAttribute(d,3));geo.computeVertexNormals();
    group.add(new G.Mesh(geo,[red,rose,cream][i]));
  });
  const ferrule=new G.Mesh(new G.CylinderGeometry(.013,.025,.118),cream);
  ferrule.position.y=.04;group.add(ferrule);
  return group;
}
