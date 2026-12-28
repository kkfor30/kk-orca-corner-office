// Only fields used by the remote display cross the machine boundary.
export function publicFields(p,name,idOf){
  return {
    id:idOf(p.id),kind:p.kind,host:name,owner:idOf(p.owner),
    ...(p.kind==='agent'?{dispatchedAt:p.dispatchedAt,stateStartedAt:p.stateStartedAt}:{}),
    name:p.name,agent:p.agent,group:p.group,
    busy:!!p.busy,asks:p.asks,askUnknown:!!p.askUnknown,recent:!!p.recent,paused:!!p.paused,
    task:p.task,activity:p.activity,look:p.look,failed:!!p.failed,finished:!!p.finished
  }
}
