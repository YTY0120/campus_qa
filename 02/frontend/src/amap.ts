/** The campus PDFs use image pixels, not geographic coordinates.
 * Open the official keyword search; let the user confirm the POI in Amap.
 * Never send image coordinates, authentication, profiles or chat history.
 */
export function amapDestination(campus: string, placeName: string) {
  const keyword = `中国人民大学${campus} ${placeName}`
  const url = new URL('https://uri.amap.com/search')
  url.search = new URLSearchParams({keyword, city: '北京', view: 'list', src: 'campus_service', callnative: '1'}).toString()
  return {keyword, url: url.toString()}
}
