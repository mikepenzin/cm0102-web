/* A Bosman networking client built from the project's C code. The hook directs the real
   nc_connect/hello to a local bridge and supplies a synthetic PROXY line before the client writes. */
#include "net_core.h"
#include "host_net.h"
#include <arpa/inet.h>
#include <stdlib.h>
#include <string.h>
#include <assert.h>
#include <stdio.h>
static int gap,local_port;
static int route(uint32_t addr,uint16_t port,intptr_t *s){
    (void)addr;(void)port;
    *s=hn_socket(1);
    assert(*s!=HN_INVALID && hn_connect(*s,htonl(INADDR_LOOPBACK),local_port,1500)==0);
    const char *head="PROXY TCP4 127.0.0.1 127.0.0.1 4444 6667\r\n";
    assert(hn_send(*s,head,strlen(head))==(long)strlen(head));
    if(gap)hn_sleep(gap);
    return 1;
}
static void screen(uint32_t c){
    const unsigned char expected[]={3,0,0,0,0,11,12,2,0,0,0,2,13,2,0,0,0,1,14,1,0,0,0,3};
    for(size_t n=0;n<sizeof expected;n++){
        unsigned char byte=0;
        assert(nc_recv(c,&byte,1)==1 && byte==expected[n]);
    }
}
int main(int argc,char **argv){
    assert(argc==3);local_port=atoi(argv[1]);gap=atoi(argv[2]);
    assert(nc_start()==0);
    const NcHooks hooks={.route=route}; nc_set_hooks(&hooks);
    nc_set_identity("0.8.1","","");
#ifdef CLASSIC
    nc_set_classic(1);
#endif
    uint32_t c=nc_socket(2,1);
    if(nc_connect(c,htonl(0xc0000201u),6667)<0){nc_close(c);return 2;}
    screen(c);
    const unsigned char click[]={4,0,0,0,6,19,21,23};
    for(int n=0;n<4;n++)assert(nc_send(c,click+n,1)==1);
    assert(nc_send(c,click+4,4)==4);
    screen(c);
    nc_close(c);return 0;
}
