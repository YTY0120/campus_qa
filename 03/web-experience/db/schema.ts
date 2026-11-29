import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core'

export const rooms=sqliteTable('trial_rooms',{
 id:text('id').primaryKey(),studentHash:text('student_hash').notNull(),staffHash:text('staff_hash').notNull(),
 created:integer('created').notNull(),expires:integer('expires').notNull()
},t=>[index('trial_rooms_expires').on(t.expires)])

export const tickets=sqliteTable('trial_tickets',{
 id:text('id').primaryKey(),room:text('room').notNull().references(()=>rooms.id,{onDelete:'cascade'}),
 owner:text('owner').notNull(),rev:integer('rev').notNull(),data:text('data').notNull()
},t=>[index('trial_tickets_room_owner').on(t.room,t.owner)])

export const rate=sqliteTable('trial_limits',{
 id:text('id').primaryKey(),n:integer('n').notNull(),until:integer('until').notNull()
},t=>[index('trial_limits_until').on(t.until)])
