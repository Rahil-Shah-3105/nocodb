import boxen from 'boxen';
const logger = new Logger('CacheMgr');

export default function () {
logger.debug('>>> Entering function()');
  console.log(`
 ${boxen(`Join the forces http://careers.nocodb.com`, {
   title: '🚀 We are Hiring!!! 🚀',
   padding: 1,
   margin: 1,
   titleAlignment: 'center',
   borderColor: 'green',
 })}
`);
}
