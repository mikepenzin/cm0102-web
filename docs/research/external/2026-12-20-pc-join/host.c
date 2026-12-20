/* Local network-core test. Feed the JS linkPlain flag at the host adapter boundary.
   The game is represented by small framed byte strings. No game data is required. */
#include "host_net.h"
#include "net_core.h"
#include <stdint.h>
#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include <assert.h>
#include <arpa/inet.h>
static hn_sock in, peer;
static int taken, plain;
int __wrap_hn_plain(hn_sock h){return h==in && plain;}
static intptr_t incoming(uint32_t *a,uint16_t *p){
    if(taken++)return HN_INVALID;
    *a=htonl(0xc0000201u);*p=6667;return in;
}
#ifdef LAYOUT
/* Selected predicates from the source file, with synthetic values for the slot and handle table. */
static unsigned char g_mem[16*1024*1024];
static int rt_screen_w=1280;
#define CLASSIC_W 800
static uint32_t rd32(const unsigned char *mem,uint32_t off){uint32_t v;memcpy(&v,mem+off,4);return v;}
static uint16_t rd16(const unsigned char *mem,uint32_t off){uint16_t v;memcpy(&v,mem+off,2);return v;}
static void put(uint32_t at,uint32_t v){memcpy(g_mem+at,&v,4);}
#include "layout.inc"
static void layout_test(uint32_t h){
    put(SLOT_BUILT,1);put(SLOT_RECORDS+0x300+SLOT_DISPLAY,REMOTE_DISPLAY);
    put(SLOT_RECORDS+0x300,2);put(NETWORK,0x1000);put(0x1000+NETWORK_SLOTS+4,3);
    put(0x1000,0x2000);put(0x2000+12,h);
    assert(nc_plain(h)==1 && display_plain_joiner()==1 && joiner_screen()==1);
    rt_screen_w=800;assert(joiner_screen()==0 && display_plain_joiner()==1);
    rt_screen_w=1280;put(SLOT_BUILT,0);assert(!display_plain_joiner() && !joiner_screen());
}
#endif
static const uint8_t packets[]={3,0,0,0,0,11,12, 2,0,0,0,2,13, 2,0,0,0,1,14, 1,0,0,0,3};
static void screen(uint32_t h){
    for(size_t i=0;i<sizeof packets;){
        unsigned n=packets[i];
        for(int j=0;j<4;j++)assert(nc_send(h,packets+i++,1)==1);
        assert(nc_send(h,packets+i,n)==(long)n);i+=n;
    }
    unsigned char b[sizeof packets];
    assert(hn_recv(peer,b,sizeof b)==(long)sizeof b && !memcmp(b,packets,sizeof b));
    assert(fwrite(b,1,sizeof b,stdout)==sizeof b);fflush(stdout);
}
int main(int argc,char **argv){
    assert(argc==2);plain=atoi(argv[1]);
    assert(nc_start()==0);nc_set_identity("0.8.1+90bbb4e4df","test","");
    const NcHooks hooks={.incoming=incoming};
    assert(hn_pair(&in,&peer)==0);
    uint32_t l=nc_socket(2,1);assert(l!=NC_INVALID);
    assert(nc_bind(l,htonl(0x7f000001u),0)==0 && nc_listen(l,16)==0 && nc_nonblocking(l,1)==0);
    nc_set_hooks(&hooks);
    uint32_t h=nc_accept(l,NULL,NULL);
    assert(h!=NC_INVALID);
#ifdef LAYOUT
    layout_test(h);
#endif
#ifdef CLASSIC
    assert(nc_classic(h)==1);
#endif
    screen(h);
    unsigned char click[8],out[8];
    assert(fread(click,1,8,stdin)==8);
    assert(hn_send(peer,click,8)==8 && nc_recv(h,out,8)==8 && !memcmp(click,out,8));
    screen(h);
    nc_close(h);hn_close(peer);nc_close(l);
    return 0;
}
