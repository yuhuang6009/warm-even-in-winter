import manimgx as m


class HelloCJK(m.Scene):
    def construct(self):
        title = m.Text("你好，ManimGX", font_size=72)
        subtitle = m.Text("本地 Python 动画演示", font_size=34)
        subtitle.next_to(title, m.DOWN, buff=0.6)
        self.play(m.Create(title), run_time=1.2)
        self.play(m.FadeIn(subtitle, shift=m.UP * 0.3), run_time=0.8)
        self.wait(1)
