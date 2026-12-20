// Offline visibility bake for the static house. Each face is sampled in its
// local frame. Red = ambient exposure, green = direct light, blue = sky.
#include <algorithm>
#include <atomic>
#include <array>
#include <cmath>
#include <cstdio>
#include <thread>
#include <vector>
using namespace std;
struct V {
  float x,y,z;
  float get(int i)const{return i==0?x:i==1?y:z;}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
  V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  V unit()const{return *this*(1.f/sqrtf(dot(*this)));}
};
struct Vertex {V p,n,c;float m,u,v;};
struct Tri {V a,b,c,center;};
vector<Tri> tris;
struct Node {
  V lo{1e5,1e5,1e5},hi{-1e5,-1e5,-1e5};
  int start,end,left=-1,right=-1;
  void add(V p){
    lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};
    hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};
  }
};
vector<Node> tree;
int make(int a,int b){
  int id=tree.size(); Node n;
  n.start=a;n.end=b;
  for(int i=a;i<b;i++){
    auto t=tris[i];n.add(t.a);n.add(t.a+t.b);n.add(t.a+t.c);
  }
  tree.push_back(n);
  if(b-a>7){
    V d=n.hi-n.lo;
    int axis=d.x>d.y?0:1;if(d.z>d.get(axis))axis=2;
    int m=(a+b)/2;
    nth_element(tris.begin()+a,tris.begin()+m,tris.begin()+b,[axis](Tri x,Tri y){
      return x.center.get(axis)<y.center.get(axis);
    });
    tree[id].left=make(a,m); tree[id].right=make(m,b);
  }
  return id;
}
bool blocked(V o,V d,float far){
  int stack[64]={0},count=1;
  V inv={1/d.x,1/d.y,1/d.z};
  while(count){
    const Node &n=tree[stack[--count]];
    V a=n.lo-o,b=n.hi-o;
    float x=a.x*inv.x,X=b.x*inv.x,y=a.y*inv.y,Y=b.y*inv.y,z=a.z*inv.z,Z=b.z*inv.z;
    if(max(max(min(x,X),min(y,Y)),max(0.f,min(z,Z)))>min(min(max(x,X),max(y,Y)),min(far,max(z,Z)))) continue;
    if(n.left>=0){stack[count++]=n.left;stack[count++]=n.right;continue;}
    for(int i=n.start;i<n.end;i++){
      const auto &t=tris[i];V h=d.cross(t.c),s=o-t.a;
      float k=1.f/t.b.dot(h),u=k*s.dot(h);
      if(u<0||u>1)continue;
      V q=s.cross(t.b);
      float v=k*d.dot(q);
      if(v<0||v+u>1)continue;
      float r=k*t.c.dot(q);
      if(r>.0005f&&r<far)return true;
    }
  }
  return false;
}
constexpr int N=2048;
unsigned char pixels[N*N*3];
struct Tile {V a,u,v,n;int x,y,w,h;};
vector<Tile> tiles;
vector<V> lights={{-2.1,3.1,-1.15},{-2.1,3.1,-6.85},{1.85,3.1,-1.15},{1.85,3.1,-6.85},
  {4.35,3.1,-1.15},{4.35,3.1,-6.85},{9.27,3.1,-1.15},{9.27,3.1,-6.85},
  {6.26,1.82,-4.97},{7.74,1.82,-4.97},{-3.29,1.33,-2.27},{0,3.1,.4},
  {2.1,3.1,1.4},{2.1,3.1,4.12},{2.1,3.1,6.85},{6.77,3.1,1.4},{6.77,3.1,4.12},{6.77,3.1,6.85}};
atomic<int> cursor{0};
vector<pair<int,int>> rows;
void bake(){
  while(true){
    int i=cursor++;
    if(i>=rows.size())break;
    const auto &t=tiles[rows[i].first];int y=rows[i].second;
    V u=t.u.unit(),v=t.v.unit();
    for(int x=-1;x<=t.w+1;x++){
      V p=t.a+t.u*clamp(x/float(t.w),.006f,.994f)+t.v*clamp(y/float(t.h),.006f,.994f)+t.n*.002f;
      int k=(t.x+x+(t.y+y)*N)*3;
      if(blocked(p,t.n,.026f)&&blocked(p+t.n*.02f,t.n*(-1),.022f)){pixels[k]=80;continue;}
      float exposure=0,sky=0,direct=0;
      constexpr int samples=28;
      for(int j=0;j<samples;j++){
        float f=(j+.5f)/samples,r=sqrtf(f),theta=j*2.399963f;
        V d=u*(r*cosf(theta))+v*(r*sinf(theta))+t.n*sqrtf(1-f);
        if(!blocked(p,d,.12f+1.2f*((j*13)%samples)/samples))exposure++;
        if(d.y>0&&!blocked(p,d,8))sky++;
      }
      for(auto l:lights){
        V d=l-p;float a=d.dot(d);
        if(a>18||t.n.dot(d)<=0)continue;
        float len=sqrtf(a);d=d*(1/len);
        if(!blocked(p,d,len-.03f))direct+=t.n.dot(d)*(.24f+.76f*max(0.f,-d.y))/(1+a*.58f);
      }
      pixels[k]=roundf(exposure*255/samples);
      pixels[k+1]=min(255.f,direct*192);
      pixels[k+2]=roundf(sky*255/samples);
    }
  }
}
int main(){
  Vertex t[3];
  while(fread(t,sizeof(Vertex),3,stdin)==3){
    auto a=t[0],b=t[1],c=t[2];
    if(a.m!=6&&a.m!=4)tris.push_back({a.p,b.p-a.p,c.p-a.p,(a.p+b.p+c.p)*(1.f/3)});
    if(a.m!=6&&b.u>a.u&&c.v>b.v){
      Tile q={a.p,b.p-a.p,c.p-b.p,a.n,int(a.u*N),int(a.v*N),int((b.u-a.u)*N),int((c.v-b.v)*N)};
      for(int y=-1;y<=q.h+1;y++)rows.emplace_back(tiles.size(),y);
      tiles.push_back(q);
    }
  }
  make(0,tris.size());
  vector<thread> pool;
  for(int i=0;i<8;i++)pool.emplace_back(bake);
  for(auto &t:pool)t.join();
  printf("P6\n%d %d\n255\n",N,N);fwrite(pixels,1,sizeof(pixels),stdout);
}
