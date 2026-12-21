import { TConsoleBase } from './base.types'
import { coloredConsole } from './console.transport'
import { ProstoLogger, TProstoLoggerTransport, TProstoLoggerTransportFn } from './logger'

const logger = new ProstoLogger({
    persistLevel: 4,
})

function useLogger(logger: TConsoleBase) {
    logger.info('use generic logger interface')
}

const classBasedTransportFn = jest.fn()
const plainTransportFn: TProstoLoggerTransportFn = jest.fn()

class TestTransport implements TProstoLoggerTransport {
    handler: TProstoLoggerTransportFn<Record<string, never>> = classBasedTransportFn
}

describe('logger', () => {
    it('must log messages', () => {
        logger.clear()
        logger.fatal('0')
        logger.error('1')
        logger.warn('2')
        logger.log('3')
        logger.info('4')
        logger.debug('5')
        logger.trace('6')
        const msgs = logger.getMessages()
        expect(msgs).toHaveLength(5)
        expect(msgs[0]).toHaveProperty('timestamp')
    })
    it('must use generic logger interface', () => {
        logger.clear()
        useLogger(logger)
        const msgs = logger.getMessages()
        expect(msgs).toHaveLength(1)
        expect(msgs[0].messages[0]).toEqual('use generic logger interface')
    })
    it('must create child logger', () => {
        logger.clear()
        const child = logger.createTopic('new topic', 2)
        child.log('new message') // filtered by level 2
        child.error('new error message')
        const msgs = logger.getMessages()
        expect(msgs).toHaveLength(1)
        expect(msgs[0].topic).toEqual('new topic')
    })
    it('must process transport fn', () => {
        const logger = new ProstoLogger({
            transports: [plainTransportFn],
        })
        logger.log('test')
        expect(plainTransportFn).toHaveBeenCalledTimes(1)
    })
    it('must process transport class', () => {
        const logger = new ProstoLogger({
            transports: [new TestTransport()],
        })
        logger.log('test')
        expect(classBasedTransportFn).toHaveBeenCalledTimes(1)
    })
    it('must log null and undefined', () => {
        const lines: string[] = []
        const logger = new ProstoLogger({
            persistLevel: 6,
            transports: [m => void lines.push(coloredConsole(m))],
        })
        logger.log('user is', undefined, null)
        logger.log(undefined)
        logger.debug(null)
        const msgs = logger.getMessages()
        expect(msgs[0].messages).toEqual(['user is', undefined, null])
        expect(msgs[1].messages).toEqual([undefined])
        expect(lines[0]).toContain('user is\nundefined\nnull')
        expect(lines[2]).toContain('null')
    })
    it('must keep a plain object that has a "stack" field', () => {
        const logger = new ProstoLogger({ persistLevel: 6 })
        const serialized = { message: 'remote', stack: 'at remote.js:1' }
        logger.error('failed', serialized)
        const [msg] = logger.getMessages()
        expect(msg.messages).toEqual(['failed', serialized])
        expect(msg.stack).toBeUndefined()
        expect(coloredConsole(msg)).toContain('at remote.js:1')
    })
    it('must move an error to the stack, or print it when it has none', () => {
        const logger = new ProstoLogger({ persistLevel: 6 })
        const bare = new Error('no stack')
        bare.stack = undefined
        logger.error('failed', new Error('boom'), bare)
        const [msg] = logger.getMessages()
        expect(msg.messages).toEqual(['failed', '[Error]: no stack'])
        expect(msg.stack?.[0]).toEqual('Error: boom')
    })
    it('must respect a level mapped to index 0', () => {
        const logger = new ProstoLogger({ persistLevel: 6, levels: ['trace', 'warn', 'error'] })
        logger.trace('t')
        logger.error('e')
        expect(logger.getMessages().map(m => [m.level, m.type])).toEqual([[0, 'trace'], [2, 'error']])
    })
    it('must respect level 0 of a child logger', () => {
        const logger = new ProstoLogger({ persistLevel: 6 })
        const child = logger.createTopic('child', 0)
        child.error('filtered')
        child.fatal('kept')
        expect(logger.getMessages().map(m => m.type)).toEqual(['fatal'])
    })
})
