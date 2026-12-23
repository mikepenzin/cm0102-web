# gdb -batch -x read_trace.gdb.py --args cm0102_recomp ...: logs every zread (0x932c30) from the start of
# AWARD_MANAGER::create_nation_awards 0x4135b0 on: file handle, position, size x count and the caller. Needs the
# symbols f_004135b0, f_00932c30, cpu and g_mem of a native build (no debug info needed). Log: $ZR_LOG.
import gdb
import os
out=open(os.environ.get("ZR_LOG","zr.log"),"w")
state={"on":False,"n":0,"pos":0}
def rd32(a):
    m=int(gdb.parse_and_eval("*(unsigned long*)&g_mem"))
    return int.from_bytes(gdb.selected_inferior().read_memory(m+a,4).tobytes(),"little")
class B(gdb.Breakpoint):
    def stop(self):
        esp=int(gdb.parse_and_eval("*((unsigned int*)&cpu+4)"))
        if self.location=="f_004135b0":
            state["on"]=True; out.write("ENTER create_nation_awards\n"); out.flush()
        elif state["on"]:
            ret=rd32(esp); size=rd32(esp+8); cnt=rd32(esp+12); fh=rd32(esp+16)
            state.setdefault(fh,0); out.write(f"{fh:#x} {state[fh]} read {size}x{cnt} from {ret:#x}\n"); state[fh]+=size*cnt; state["n"]+=1
            if state["n"]>20000: state["on"]=False
            out.flush()
        return False
B("f_004135b0"); B("f_00932c30")
gdb.execute("run")
