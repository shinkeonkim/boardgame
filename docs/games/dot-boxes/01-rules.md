# 점과 상자 규칙

전통 종이 게임 Dots and Boxes를 2인용으로 구현한다. 빈 변 하나를 그어 상자를 완성하면 상자를 얻고 한 번 더 둔다. 한 변으로 두 상자를 닫으면 둘 다 얻는다. 모든 변이 채워지면 상자 수가 많은 사람이 이기며, 같으면 무승부다. 기본값은 4×4 상자이고 3×3도 제공한다. 여러 판에서는 선공을 교대하고 획득 상자 수를 합산한다.

근거는 [Berkeley GAMESMAN의 Dots and Boxes 항목](https://people.eecs.berkeley.edu/~ddgarcia/software/gamesman/GAMESMAN.pdf)이다.
