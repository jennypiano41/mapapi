# 길곁 거리 측정

장소를 검색하고 자동차 이동 거리와 OpenStreetMap 경로를 확인하는 정적 웹앱입니다.

## 실행

`index.html`을 브라우저에서 열거나 정적 파일 서버로 실행하면 됩니다. 패키지 설치나 빌드 단계가 없습니다.

## Vercel 배포

1. 이 폴더의 파일을 GitHub 저장소에 올립니다.
2. Vercel에서 **Add New → Project**를 선택하고 저장소를 Import합니다.
3. 별도 환경 변수나 데이터베이스 설정 없이 기본값으로 Deploy합니다.

빌드 명령은 필요하지 않습니다. Vercel은 `index.html`을 포함한 정적 파일을 제공합니다.

## 데이터 제공 및 유의사항

- 장소 검색: [Nominatim](https://nominatim.openstreetmap.org/)
- 자동차 경로 및 거리: [OSRM demo server](https://router.project-osrm.org/)
- 지도: [OpenStreetMap](https://www.openstreetmap.org/)
- Nominatim 이용 정책에 맞춰 검색 요청 사이에 최소 1초 간격을 둡니다. 무료 공개 서비스이므로 요청량 제한이나 일시적 장애가 있을 수 있습니다.
- OSRM 공개 데모는 운영 보장 서비스가 아닙니다. 상용/대량 트래픽이 예상되면 적절한 경로 서비스로 교체해야 합니다.
- 지도 및 지리 데이터에는 [OpenStreetMap 저작자 표시](https://www.openstreetmap.org/copyright)가 적용됩니다.
