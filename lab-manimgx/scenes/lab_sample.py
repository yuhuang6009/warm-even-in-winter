import manimgx as m


class LabScene(m.Scene):
    def construct(self):
        title = m.Text("AI Lab · ManimGX", font_size=64).to_edge(m.UP, buff=1.0)
        subtitle = m.Text("本地 Python 动画实验台", font_size=30)
        subtitle.next_to(title, m.DOWN, buff=0.4)
        circle = m.Circle(radius=1.1, color=m.BLUE)
        square = m.Square(side_length=2.1, color=m.YELLOW)
        shapes = m.VGroup(circle, square).arrange(m.RIGHT, buff=1.2)
        shapes.shift(m.DOWN * 1.2)

        self.play(m.Write(title), run_time=1)
        self.play(m.FadeIn(subtitle, shift=m.UP * 0.2), run_time=0.6)
        self.play(m.Create(shapes), run_time=1.2)
        self.play(m.Transform(circle, square), run_time=1)
        self.wait(1)
