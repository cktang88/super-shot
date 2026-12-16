// Three chapters per location, advancing through successive sections.
// [spawn, role, world-time offset, armor]. The first role in sections
// two and three walks in through that section's physical entrance.
const stage=(...waves)=>waves.map(wave=>wave.map(([spot,kind,at=0,armor=false])=>[spot,kind,at,armor]))
const A=true

export const nightMail=[
  stage(
    [[0,'pulse'],[3,'saber',1.3]],
    [[7,'saber'],[8,'pulse',1.15]],
    [[13,'pulse'],[10,'saber'],[12,'maul',1.6]]),
  stage(
    [[1,'saber'],[2,'pulse'],[4,'maul',1.5]],
    [[7,'pulse',0,A],[5,'saber'],[9,'stream',1.65]],
    [[13,'saber'],[11,'pulse'],[14,'lance',1.45],[10,'maul',2.6]]),
  stage(
    [[0,'pulse',0,A],[3,'saber'],[2,'stream',1.3],[4,'maul',2.3]],
    [[7,'scatter'],[6,'maul'],[8,'saber',1],[9,'stream',2.1]],
    [[13,'lance',0,A],[11,'saber'],[12,'scatter',1],[10,'saber',2],[14,'maul',3]]),
]
export const steamHouse=[
  stage(
    [[0,'pulse'],[1,'saber'],[4,'maul',1.3]],
    [[7,'stream'],[6,'saber'],[8,'pulse',1.4]],
    [[13,'saber'],[10,'pulse'],[12,'scatter',1.3],[14,'maul',2.4]]),
  stage(
    [[1,'saber'],[2,'pulse'],[3,'scatter',1.3],[4,'maul',2]],
    [[7,'saber',0,A],[8,'lance'],[5,'pulse',1.2],[6,'maul',2.5]],
    [[13,'stream'],[11,'saber'],[14,'scatter',1],[10,'maul',2],[12,'saber',3]]),
  stage(
    [[0,'stream'],[4,'saber'],[1,'maul',1,A],[3,'lance',2]],
    [[7,'scatter'],[6,'saber'],[5,'stream',1],[8,'maul',1.7],[9,'pulse',2.7]],
    [[13,'lance',0,A],[10,'saber'],[12,'stream',.9],[11,'maul',2],[14,'scatter',3]]),
]
export const backstage=[
  stage(
    [[0,'saber'],[1,'pulse'],[2,'maul',1.3]],
    [[7,'scatter'],[5,'saber'],[6,'pulse',1.1]],
    [[9,'lance'],[8,'maul'],[10,'saber',1.2],[11,'pulse',2.2]]),
  stage(
    [[0,'pulse'],[2,'saber'],[1,'stream',1.2],[3,'maul',2.4]],
    [[7,'saber'],[4,'scatter',0,A],[6,'pulse',1.4],[5,'maul',2.4]],
    [[9,'stream'],[8,'saber'],[11,'lance',1.1],[10,'maul',2.3]]),
  stage(
    [[0,'saber',0,A],[3,'lance'],[2,'stream',1],[1,'maul',2.1]],
    [[7,'stream'],[5,'scatter'],[6,'saber',1],[4,'maul',2],[7,'pulse',2.9]],
    [[9,'saber'],[8,'scatter'],[11,'lance',.9,A],[10,'maul',1.75],[9,'stream',2.8]]),
]
