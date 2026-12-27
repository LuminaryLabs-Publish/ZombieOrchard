// Offline orthographic triangles. Coordinates are converted into the shared
// Blender convention by export.mjs. This diagnostic deliberately excludes post FX.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>
#include <zlib.h>
using namespace std;
struct V {
 float x,y,z;
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V unit()const{float s=1/sqrtf(max(1e-20f,dot(*this)));return{x*s,y*s,z*s};}
};
struct Vertex{V p,c;};
using RGB=array<unsigned char,3>;
const int N=1024;
static void word(FILE *f,unsigned x){unsigned b=__builtin_bswap32(x);fwrite(&b,1,4,f);}
static void chunk(FILE*f,const char* tag,const unsigned char* bytes,size_t length){
 word(f,length);fwrite(tag,1,4,f);
 auto sum=crc32(0,(const Bytef*)tag,4);
 if(length){fwrite(bytes,1,length,f);sum=crc32(sum,bytes,length);}
 word(f,sum);
}
static void png(string name,vector<RGB>&a){
 FILE*f=fopen(name.c_str(),"wb");if(!f)exit(4);
 fwrite("\211PNG\r\n\032\n",1,8,f);
 const unsigned char h[]={0,0,4,0,0,0,4,0,8,2,0,0,0};
 chunk(f,"IHDR",h,13);
 vector<unsigned char>raw((N*3+1)*N),buf(compressBound(raw.size()));
 for(int y=0;y<N;y++)copy_n((unsigned char*)&a[y*N],N*3,&raw[y*(N*3+1)+1]);
 uLong len=buf.size();if(compress2(buf.data(),&len,raw.data(),raw.size(),1)!=Z_OK)exit(5);
 chunk(f,"IDAT",buf.data(),len);chunk(f,"IEND",nullptr,0);if(fclose(f))exit(6);
}
struct Face{V a,b,c;RGB shade;};
void render(string path,const vector<Vertex>&mesh,V eye,string view){
 eye=eye.unit();
 V up=abs(eye.z)>.999f?V{0,eye.z,0}:V{0,0,1};
 V right=up.cross(eye).unit();up=eye.cross(right);
 vector<V>q(mesh.size());
 float l=1e20,r=-1e20,t=1e20,b=-1e20;
 for(size_t i=0;i<mesh.size();i++){
  auto v=mesh[i].p;
  V p={v.dot(right),-v.dot(up),v.dot(eye)};
  q[i]=p;l=min(p.x,l);r=max(p.x,r);t=min(t,p.y);b=max(b,p.y);
 }
 float scale=(N*.90f)/max(.0001f,max(r-l,b-t));
 for(auto&v:q){v.x=(v.x-(r+l)*.5f)*scale+N*.5f;v.y=(v.y-(t+b)*.5f)*scale+N*.5f;}
 vector<float> zbuf(N*N,-1e30f);
 vector<RGB> img(N*N,{223,222,210});
 int coverage=0;
 for(size_t i=0;i<mesh.size();i+=3){
   V a=q[i],d=q[i+1],e=q[i+2],u=d-a,v=e-a;
   float det=u.x*v.y-u.y*v.x;
   if(abs(det)<1e-7)continue;
   float inv=1.f/det;
   int x0=max(0,int(min({a.x,d.x,e.x}))),x1=min(N-1,int(max({a.x,d.x,e.x})));
   int y0=max(0,int(min({a.y,d.y,e.y}))),y1=min(N-1,int(max({a.y,d.y,e.y})));
   V n=(mesh[i+1].p-mesh[i].p).cross(mesh[i+2].p-mesh[i].p).unit();
   float k=n.dot(eye)<0?-1:1;
   float shade=.54f+.48f*max(0.f,k*n.dot(V{-.43f,-.38f,.82f}))+.16f*abs(n.dot(eye))+.19f*k*n.dot(up);
   auto chan=[&](float f){return (unsigned char)clamp(int(250*sqrtf(max(0.f,f)*shade)+6),0,255);};
   V c=mesh[i].c;
   RGB rgb{chan(c.x),chan(c.y),chan(c.z)};
   for(int y=y0;y<=y1;y++){
    float dy=(y+.5f-a.y);
    for(int x=x0;x<=x1;x++){
     float dx=(x+.5f-a.x),s=(dx*v.y-dy*v.x)*inv,h=(u.x*dy-u.y*dx)*inv;
     if(s<0||h<0||s+h>1)continue;
     float z=a.z+u.z*s+v.z*h;int j=x+N*y;
     if(z>zbuf[j]){coverage+=zbuf[j]<-1e29f;zbuf[j]=z;img[j]=rgb;}
    }
   }
 }
 png(path+"-"+view+".png",img);
 cout<<coverage<<" ";
}
int main(){
 string path;
 while(cin>>path){
  ifstream f(path+".mesh",ios::binary|ios::ate);
  if(!f)return 2;
  size_t n=f.tellg(); if(!n||n%(3*sizeof(Vertex)))return 3;
  f.seekg(0);vector<Vertex> mesh(n/sizeof(Vertex));f.read((char*)mesh.data(),n);if(!f)return 7;
  render(path,mesh,{0,-1,0},"front");render(path,mesh,{0,1,0},"rear");
  render(path,mesh,{-1,0,0},"left");render(path,mesh,{1,0,0},"right");
  render(path,mesh,{0,0,1},"top");render(path,mesh,{0,0,-1},"underside");
  render(path,mesh,{1,-1,.75f},"three-quarter");cout<<endl;
 }
}
