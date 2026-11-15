namespace Bashkiria.Events.Parser.Parsing;

/// <summary>Missing optional facts are warnings; unknown issue codes require review.</summary>
public static class ParsingIssuePolicy
{
    public static bool IsBlocking(ParsingIssue issue) => issue.Code is not ("unknown_price" or "unknown_age");

    public static decimal Confidence(IEnumerable<ParsingIssue> issues) =>
        Math.Clamp(0.95m - issues.Sum(issue => IsBlocking(issue) ? 0.1m : 0.01m), 0.1m, 0.95m);
}
