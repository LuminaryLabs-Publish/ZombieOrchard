// Read the filter-0 RGB PNGs produced by render.cpp. Area sample into
// row-major review sheets. Seven cameras are contiguous for each model.
#include <algorithm>
#include <array>
#include <cstdint>
#include <iostream>
#include <fstream>
#include <vector>
#include <string>
#include <zlib.h>
using namespace std;
int main(int argc,char** argv){
 int w=atoi(argv[1]),cols=atoi(argv[2]),rows=atoi(argv[3]),gap=w/10, stride=1024/w;
 int width=cols*(w*7+gap),height=rows*(w+gap);
 vector<unsigned char> doc(width*height*3,45),buf(1024*3073);
 string filename;int i=0;
 while(cin>>filename){
   ifstream f(filename,ios::binary|ios::ate);if(!f)return 2;
   size_t len=f.tellg();f.seekg(41);
   vector<unsigned char> b(len);f.read((char*)b.data(),len-57);
   uLong n=buf.size();if(uncompress(buf.data(),&n,b.data(),len-57)!=Z_OK||n!=buf.size())return 3;
   int x0=i/7%cols*(7*w+gap)+i%7*w, y0=i/7/cols*(w+gap);
   if(y0>=height)return 4;
   for(int y=0;y<w;y++)for(int x=0;x<w;x++){
     int r=0,g=0,blue=0;
     for(int u=0;u<stride;u++){
       auto src=&buf[(stride*y+u)*3073+1+x*3*stride];
       for(int v=0;v<stride;v++){r+=*src++;g+=*src++;blue+=*src++;}
     }
     auto dst=&doc[((y0+y)*width+x0+x)*3];
     dst[0]=r/(stride*stride);dst[1]=g/(stride*stride);dst[2]=blue/(stride*stride);
   }
   i++;
 }
 cout<<"P6\n"<<width<<" "<<height<<"\n255\n";
 cout.write((char*)doc.data(),doc.size());
}
