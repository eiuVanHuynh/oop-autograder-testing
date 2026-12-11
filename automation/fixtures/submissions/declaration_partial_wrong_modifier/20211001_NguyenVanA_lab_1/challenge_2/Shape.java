abstract class Shape {
    public abstract double area();

    public String describe() {
        return getClass().getSimpleName() + " area=" + String.format("%.2f", area());
    }
}
