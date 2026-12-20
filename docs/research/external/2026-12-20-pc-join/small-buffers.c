/* Test-only shim to force the queue on a kernel accepting a full 3 MiB write. */
#include <sys/socket.h>
int __real_socket(int,int,int);
int __wrap_socket(int family, int type, int proto){
    int fd=__real_socket(family,type,proto), n=32768;
    if(fd>=0 && family==AF_INET && (type&SOCK_STREAM))setsockopt(fd,SOL_SOCKET,SO_SNDBUF,&n,sizeof(n));
    return fd;
}
