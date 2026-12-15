using System.Text.RegularExpressions;

internal static class CatalogueLookup {
    public static string? Url(string route) {
        var match=Regex.Match(route,@"^(maze|suggest)/([A-Za-z0-9%_.!~'()*-]{1,512})$");
        if(match.Success) {
            string query=Uri.UnescapeDataString(match.Groups[2].Value).Trim();
            if(query.Length is 0 or >120 || query is "." or "..")return null;
            string term=Uri.EscapeDataString(query);
            return match.Groups[1].Value=="maze" ?
                "https://api.tvmaze.com/search/shows?q="+term :
                "https://v3.sg.media-imdb.com/suggestion/x/"+term+".json";
        }
        if(Regex.IsMatch(route,@"^episodes/[0-9]{1,7}$"))
            return "https://api.tvmaze.com/shows/"+route[9..]+"/episodes";
        return null;
    }
}
