import {register} from 'tsx/esm/api';

register();

const {startRoosterArenaServer} = await import('./src/server/onlineServer');
await startRoosterArenaServer();
