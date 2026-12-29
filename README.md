<div align="center">

<img src="icons/icon128.png" width="96" alt="별점 낮은순 리뷰 보기 아이콘">

# 별점 낮은순 리뷰 보기

**식당에 가기 전에, 단점부터 확인하세요.**
네이버 플레이스(지도) 식당 리뷰를 별점 낮은 순으로 정렬해 주는 크롬 확장 프로그램이에요.

![version](https://img.shields.io/badge/version-1.0.5-ff5a36)
![manifest](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)
![chrome web store](https://img.shields.io/badge/Chrome_Web_Store-심사_중-lightgrey)
![data](https://img.shields.io/badge/데이터_수집-없음-2ea44f)

<img src="store/assets/promo-marquee-1400x560.png" alt="별점 낮은순 리뷰 보기 소개 이미지" width="100%">

</div>

<br>

## ✨ 이런 걸 해요

| | |
|---|---|
| ⭐ **별점 낮은순 정렬** | 버튼 하나로 최신 리뷰 100개를 불러와 1점부터 차례로 보여 줘요 |
| ➕ **100개 더 보기** | 더 보고 싶을 때만 100개씩 추가로 불러와요 |
| 📊 **별점 분포 막대** | 앱 스토어처럼 ★1~★5 막대로 분위기를 한눈에, 1~2점은 빨간색 |
| 📤 **가게 정보 공유** | `공유`를 누르면 평균 별점·막대 분포·항목별 평가·아쉬웠다는 리뷰 3개·가게 링크가 깔끔하게 정리돼 복사돼요. 카톡에 붙여넣어 같이 갈 사람과 의논하세요 |
| 📋 **항목별 평가** | 맛·서비스·청결·가성비를 **좋음 / 보통 / 주의**로 보여 줘요. 1~2점 리뷰에 그 항목 불만이 얼마나 있는지로 정해요 |
| 🔍 **원하는 별점만 보기** | 막대를 누르면 그 별점만, 여러 개를 누르면 함께 보여 줘요 (★1만, ★1+★2 등) |
| ↩️ **원래대로** | 보던 정렬(추천순 등)과 화면 그대로 돌아가요 |
| 🧭 **친절한 안내** | 툴바 아이콘을 누르면 사용법이, 가게 홈에서는 리뷰 탭 안내가 떠요 |

<br>

## 📸 미리 보기

<table>
  <tr>
    <td width="50%"><img src="store/assets/screenshot-2-sorted.png" alt="별점 낮은순으로 정렬된 화면"></td>
    <td width="50%"><img src="store/assets/screenshot-3-low-only.png" alt="1~2점 리뷰만 보는 화면"></td>
  </tr>
  <tr>
    <td align="center">별점 낮은순 정렬 + 분포 요약</td>
    <td align="center">★1 막대를 눌러 1점만 보기</td>
  </tr>
</table>

<sub>※ 미리 보기는 가상의 가게와 리뷰로 만든 데모 화면이에요.</sub>

<br>

## 🚀 시작하기

### 크롬 웹 스토어에서 설치 (추천)

[![Chrome 웹 스토어](https://img.shields.io/badge/Chrome%20%EC%9B%B9%20%EC%8A%A4%ED%86%A0%EC%96%B4-%EC%84%A4%EC%B9%98%ED%95%98%EA%B8%B0-ff5a36?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/nnpnidpmfojmedmdklnjljbkijghockl)

버튼을 눌러 **Chrome에 추가**하면 끝이에요. 업데이트도 자동으로 받아요. (PC 크롬에서 열어 주세요)

### 직접 설치 (최신 개발 버전)

[![download](https://img.shields.io/github/v/release/insideon/naver-review-sorter?label=%EB%8B%A4%EC%9A%B4%EB%A1%9C%EB%93%9C&color=ff5a36&style=for-the-badge)](https://github.com/insideon/naver-review-sorter/releases/latest)

1. [**최신 릴리즈**](https://github.com/insideon/naver-review-sorter/releases/latest)의 Assets에서 `naver-review-sorter-<버전>.zip`을 내려받아 **압축을 풀어요.**
2. 크롬 주소창에 `chrome://extensions`를 입력하고 오른쪽 위 **개발자 모드**를 켜요.
3. **압축해제된 확장 프로그램을 로드**를 누르고 압축을 푼 폴더를 선택해요.

> [!NOTE]
> 직접 설치한 버전은 자동으로 업데이트되지 않아요. 새 버전이 나오면 같은 방법으로 다시 받아 주세요.
> 웹 스토어에 게시되면 스토어에서 설치하는 걸 추천해요.

<details>
<summary>개발자라면: 저장소를 그대로 불러오기</summary>

```bash
git clone https://github.com/insideon/naver-review-sorter.git
```
내려받은 폴더를 3번에서 그대로 선택하면 돼요.
</details>

<br>

## 📖 사용법

1. [네이버 지도](https://map.naver.com)에서 식당을 열고 **리뷰** 탭으로 가요.
2. 오른쪽 아래 <kbd>별점 낮은순</kbd> 버튼을 눌러요.
3. 몇 초 뒤 별점이 낮은 리뷰부터 정렬돼요. 정렬을 최신순으로 바꾸는 것까지 알아서 해요.

> [!TIP]
> 결과 위에 "최근 리뷰 100개 기준"처럼 무엇을 기준으로 정렬했는지 표시돼요.
> 더 많이 보고 싶으면 <kbd>100개 더 보기</kbd>를 누르세요.

<br>

## ❓ 자주 묻는 질문

<details>
<summary><b>"별점 없음"으로 나오는 리뷰는 뭔가요?</b></summary>
<br>
네이버는 2026년 7월부터 리뷰에 별점을 다시 받기 시작했어요. 그 전에 쓴 리뷰에는 별점이 없어서 맨 아래 "별점 없음"으로 모여요.
</details>

<details>
<summary><b>버튼이 안 보여요.</b></summary>
<br>
버튼은 식당의 <b>방문자 리뷰 탭</b>에서만 나타나요. 리뷰가 하나도 없는 가게나 블로그 리뷰 탭에서는 보이지 않아요.
PC 네이버 지도에서는 화면 오른쪽 아래가 아니라 <b>왼쪽 가게 정보 패널의 오른쪽 아래</b>에 떠요.
</details>

<details>
<summary><b>모든 리뷰를 다 불러오지는 않나요?</b></summary>
<br>
리뷰가 수천 개인 가게도 있어서, 처음에는 최신 리뷰 100개만 불러와요(5초 안팎). 더 필요하면 <b>100개 더 보기</b>로 늘릴 수 있어요.
별점이 있는 리뷰를 다 불러오면(2026년 7월 이전 구간에 도달하면) 알아서 멈춰요.
</details>

<details>
<summary><b>갑자기 동작하지 않아요.</b></summary>
<br>
네이버가 화면 구조를 바꾸면 동작하지 않을 수 있어요. <a href="https://github.com/insideon/naver-review-sorter/issues">이슈</a>로 알려 주시면 빠르게 고칠게요.
</details>

<br>

## 🔒 개인정보

- 어떤 데이터도 **수집하거나 외부로 보내지 않아요.** 모든 처리는 열려 있는 페이지 안에서만 일어나요.
- 저장하는 건 "사용 안내를 닫았음" 표시 하나뿐이고, 브라우저 안에만 남아요.
- 동작하는 사이트는 `pcmap.place.naver.com`, `m.place.naver.com` 두 곳뿐이에요.

자세한 내용은 [개인정보처리방침](store/PRIVACY.md)을 확인해 주세요.

<br>

## 🛠️ 개발

<details>
<summary><b>프로젝트 구조</b></summary>

```
naver-review-sorter/
├── manifest.json        # 확장 설정 (Manifest V3)
├── src/
│   ├── core.js          # 별점 파싱·정렬·요약 (DOM 없음, 테스트 대상)
│   ├── content.js       # 네이버 페이지에 버튼·패널·안내를 붙이는 스크립트
│   └── content.css
├── popup/               # 툴바 아이콘 팝업 (사용법)
├── icons/               # 아이콘 (원본 icon.svg)
├── store/               # 웹 스토어 등록 문구·이미지·개인정보처리방침·데모 페이지
├── scripts/package.sh   # 업로드용 zip 만들기
└── tests/               # node --test
```
</details>

<details>
<summary><b>테스트, 패키징, 릴리즈</b></summary>

```bash
npm test                  # 별점 파싱·정렬 로직 테스트
./scripts/package.sh      # dist/naver-review-sorter-<버전>.zip 생성
gh release create v<버전> dist/naver-review-sorter-<버전>.zip   # GitHub 릴리즈
```

새 버전을 낼 때는 `manifest.json`의 `version`을 올린 뒤 다시 패키징해서 개발자 대시보드와 GitHub 릴리즈에 올려요.
등록 문구는 [`store/LISTING.md`](store/LISTING.md)에 정리돼 있어요.
</details>

<details>
<summary><b>동작 원리</b></summary>
<br>

- 네이버 정렬을 최신순으로 바꾼 뒤 "펼쳐서 더보기"를 자동으로 눌러 100개씩 불러와요. 더 없거나, 별점 없는 리뷰가 10개 연달아 나오거나, 6초 동안 늘지 않으면 멈춰요.
- "원래대로"를 누르면 사용자가 보던 정렬로 되돌려요.
- 정렬은 리뷰 요소를 옮기지 않고 CSS `order`만 바꿔요. 네이버(React)가 관리하는 화면을 건드리지 않으려는 거예요.
- 네이버가 목록을 다시 그리거나(정렬 탭 변경 등) 다른 페이지로 이동하면 정렬을 깔끔하게 해제해요.
</details>

<br>

---

<div align="center">
<sub>이 확장 프로그램은 네이버(NAVER Corp.)와 무관한 비공식 도구예요.</sub><br>
<sub>Made by <b>루펜드</b> · 문의 <a href="mailto:contact@loofend.com">contact@loofend.com</a></sub>
</div>
