"use strict";


function registerChunk036(app, __engineCtx) {
app.addHook('onReady', async () => {
        const io = __engineCtx.getIOServer();
        if (io) {
            try {
                app.log.info('[Anticeil Call Engine] Bound to Socket.IO server onReady');
            } catch (e) {}
            io.on('connection', (socket) => {
                __engineCtx.attachCallEngineToSocket(socket);
            });
            if (io.sockets && io.sockets.sockets) {
                for (const [_, s] of io.sockets.sockets) {
                    __engineCtx.attachCallEngineToSocket(s);
                }
            }
        }
    });
app.addHook('onClose', async () => {
        clearInterval(__engineCtx.schedInterval);
    });
}

module.exports = { registerChunk036 };
