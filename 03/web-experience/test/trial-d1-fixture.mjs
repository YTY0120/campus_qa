import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
export function fixtureDb(){
 const conn=new DatabaseSync(':memory:')
 conn.exec('PRAGMA foreign_keys=ON')
 conn.exec(readFileSync(new URL('../drizzle/0000_trial_rooms.sql',import.meta.url),'utf8'))
 function prepare(sql,args=[]){
  const stmt=conn.prepare(sql)
  return {bind(...values){return prepare(sql,values)},async first(){return stmt.get(...args)||null},async all(){return {results:stmt.all(...args)}},
   async run(){return {meta:{changes:Number(stmt.run(...args).changes)}}}}
 }
 return {conn,env:{DB:{prepare,async batch(rows){conn.exec('BEGIN');try{const a=[];for(const stmt of rows)a.push(await stmt.run());conn.exec('COMMIT');return a}catch(e){conn.exec('ROLLBACK');throw e}}}}}
}
